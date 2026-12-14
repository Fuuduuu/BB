mod backup;
mod clock;
mod copy;
mod db;
mod error;
mod pending;
pub(crate) mod photo_protocol;
mod photo_validation;
mod photos;
mod recent;
mod restore;
mod schema;
pub(crate) mod sidecars;

pub use backup::{BackupInfoDto, BackupKind};
pub use clock::{Clock, SystemClock};
pub use copy::{CopyRequest, CopyResultDto};
pub use error::{Reason, StorageErrorDto, StorageResult};
pub use pending::replace_token;
use pending::PendingFile;
pub use photo_protocol::PhotoResponse;
pub use photos::PhotoRefDto;
pub use recent::RecentDto;
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex, MutexGuard, Weak,
    },
};
use ts_rs::TS;

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../../packages/adapters/src/bindings/")]
pub struct OpenedProjectDto {
    pub session: String,
    pub project_id: String,
    pub file_id: String,
    pub path: String,
    pub doc_json: String,
    pub view_json: Option<String>,
    pub format_version: u32,
    pub read_only: bool,
    pub saved_at: String,
    pub backup_failed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../../packages/adapters/src/bindings/")]
pub struct SaveProjectResultDto {
    pub backup_failed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../../packages/adapters/src/bindings/")]
pub struct JournalDto {
    pub at: String,
    pub kind: String,
    pub command_id: String,
    pub request_id: Option<String>,
    pub source: String,
    pub summary: String,
}

#[derive(Clone)]
pub struct ProjectStore {
    state: Arc<StoreState>,
}

struct StoreState {
    sessions: Mutex<SessionTable>,
    release_lock: Mutex<()>,
    app_data: PathBuf,
    clock: Arc<dyn Clock + Send + Sync>,
    recent_lock: Mutex<()>,
    backup_locks: Mutex<HashMap<String, Weak<Mutex<()>>>>,
}

#[derive(Default)]
struct SessionTable {
    by_id: HashMap<String, Arc<Session>>,
    order: Vec<String>,
    reserved: Vec<PathBuf>,
    generation: u64,
    releasing: bool,
}

struct Session {
    path: PathBuf,
    // Closing takes the database out so callers that already looked up this
    // session cannot write through a stale handle once the close has succeeded.
    db: Mutex<Option<db::ProjectDb>>,
    retired: AtomicBool,
    backup_lock: Arc<Mutex<()>>,
    backup_retry: backup::BackupRetry,
}

impl Session {
    fn with_db<T>(
        &self,
        operation: impl FnOnce(&mut db::ProjectDb) -> StorageResult<T>,
    ) -> StorageResult<T> {
        let mut slot = storage_lock(&self.db)?;
        if self.retired.load(Ordering::Acquire) {
            return Err(unknown_session());
        }
        operation(slot.as_mut().ok_or_else(unknown_session)?)
    }
}

fn storage_lock<T>(mutex: &Mutex<T>) -> StorageResult<MutexGuard<'_, T>> {
    mutex.lock().map_err(|_| unknown_session())
}

fn unknown_session() -> StorageErrorDto {
    StorageErrorDto::new(Reason::Unknown)
}

struct PathReservation<'a> {
    store: &'a ProjectStore,
    path: PathBuf,
    generation: u64,
}

impl Drop for PathReservation<'_> {
    fn drop(&mut self) {
        if let Ok(mut sessions) = self.store.sessions() {
            sessions
                .reserved
                .retain(|path| !same_project_path(path, &self.path));
        }
    }
}

pub(super) fn display_path(path: &Path) -> StorageResult<String> {
    let text = path
        .to_str()
        .ok_or_else(|| StorageErrorDto::new(Reason::Unknown))?;
    #[cfg(windows)]
    if let Some(std::path::Component::Prefix(prefix)) = path.components().next() {
        use std::path::Prefix;
        match prefix.kind() {
            Prefix::VerbatimDisk(_) => return Ok(text[4..].to_owned()),
            Prefix::VerbatimUNC(..) => return Ok(format!(r"\\{}", &text[8..])),
            _ => {}
        }
    }
    Ok(text.to_owned())
}

pub(super) fn same_project_path(left: &Path, right: &Path) -> bool {
    if left == right {
        return true;
    }
    #[cfg(windows)]
    {
        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn CompareStringOrdinal(
                left: *const u16,
                left_len: i32,
                right: *const u16,
                right_len: i32,
                ignore_case: i32,
            ) -> i32;
        }

        let (Ok(left), Ok(right)) = (display_path(left), display_path(right)) else {
            return false;
        };
        let left: Vec<u16> = left.replace('/', "\\").encode_utf16().collect();
        let right: Vec<u16> = right.replace('/', "\\").encode_utf16().collect();
        let (Ok(left_len), Ok(right_len)) = (i32::try_from(left.len()), i32::try_from(right.len()))
        else {
            return false;
        };
        // Both UTF-16 buffers are valid for their explicit lengths during the call.
        let ordering =
            unsafe { CompareStringOrdinal(left.as_ptr(), left_len, right.as_ptr(), right_len, 1) };
        ordering == 2
    }
    #[cfg(not(windows))]
    false
}

fn absolute(path: &Path) -> StorageResult<PathBuf> {
    if path.exists() {
        Ok(dunce::canonicalize(path)?)
    } else {
        let path = std::path::absolute(path)?;
        Ok(dunce::simplified(&path).to_path_buf())
    }
}

impl ProjectStore {
    pub fn new(app_data: PathBuf, clock: Arc<dyn Clock + Send + Sync>) -> Self {
        Self {
            state: Arc::new(StoreState {
                sessions: Mutex::new(SessionTable::default()),
                release_lock: Mutex::new(()),
                app_data,
                clock,
                recent_lock: Mutex::new(()),
                backup_locks: Mutex::new(HashMap::new()),
            }),
        }
    }

    fn sessions(&self) -> StorageResult<MutexGuard<'_, SessionTable>> {
        storage_lock(&self.state.sessions)
    }

    fn session(&self, id: &str) -> StorageResult<Arc<Session>> {
        self.sessions()?
            .by_id
            .get(id)
            .cloned()
            .ok_or_else(unknown_session)
    }

    fn latest_session(&self, id: &str) -> Option<Arc<Session>> {
        let sessions = self.sessions().ok()?;
        if sessions.order.last()?.as_str() != id {
            return None;
        }
        sessions.by_id.get(id).cloned()
    }

    fn with_session<T>(
        &self,
        id: &str,
        operation: impl FnOnce(&mut db::ProjectDb) -> StorageResult<T>,
    ) -> StorageResult<T> {
        self.session(id)?.with_db(operation)
    }

    fn reserve_path(&self, path: PathBuf) -> StorageResult<PathReservation<'_>> {
        // Resolve directory aliases before taking the table lock. The key of
        // a missing destination must stay the same after its first publication.
        let path = path
            .parent()
            .zip(path.file_name())
            .and_then(|(parent, name)| {
                dunce::canonicalize(parent)
                    .ok()
                    .map(|parent| parent.join(name))
            })
            .unwrap_or(path);
        let mut sessions = self.sessions()?;
        if sessions.releasing
            || sessions
                .by_id
                .values()
                .any(|session| same_project_path(&session.path, &path))
            || sessions
                .reserved
                .iter()
                .any(|reserved| same_project_path(reserved, &path))
        {
            return Err(StorageErrorDto::new(Reason::Locked));
        }
        sessions.reserved.push(path.clone());
        Ok(PathReservation {
            store: self,
            path,
            generation: sessions.generation,
        })
    }

    fn destination(&self, path: &Path, exclusive: bool) -> StorageResult<PathReservation<'_>> {
        let reserved = self.reserve_path(absolute(path)?).map_err(|error| {
            if exclusive && error.reason == Reason::Locked {
                StorageErrorDto::new(Reason::PathTaken)
            } else {
                error
            }
        })?;
        if exclusive {
            if sidecars::occupied(&reserved.path)? {
                return Err(StorageErrorDto::new(Reason::PathTaken));
            }
            return Ok(reserved);
        }
        match fs::metadata(&reserved.path) {
            Ok(metadata) if metadata.permissions().readonly() => {
                return Err(StorageErrorDto::new(Reason::ReadOnly));
            }
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => return Err(error.into()),
            _ => {}
        }
        Ok(reserved)
    }

    fn backup_lock(&self, project_id: &str) -> StorageResult<Arc<Mutex<()>>> {
        // Distinct sessions may write into the same project's backup directory.
        // Preserve serialization for that directory without blocking other projects.
        let mut locks = storage_lock(&self.state.backup_locks)?;
        locks.retain(|_, lock| lock.strong_count() > 0);
        if let Some(lock) = locks
            .iter()
            .find(|(id, _)| same_project_path(Path::new(id), Path::new(project_id)))
            .and_then(|(_, lock)| lock.upgrade())
        {
            return Ok(lock);
        }
        let lock = Arc::new(Mutex::new(()));
        locks.insert(project_id.to_owned(), Arc::downgrade(&lock));
        Ok(lock)
    }

    fn register(&self, db: db::ProjectDb, generation: u64) -> StorageResult<OpenedProjectDto> {
        let mut opened = db.describe(uuid::Uuid::new_v4().to_string())?;
        if !db.read_only {
            let backup_result = (|| {
                let lock = self.backup_lock(&opened.project_id)?;
                let _guard = storage_lock(&lock)?;
                backup::daily(&self.state.app_data, &db, self.state.clock.now())
            })();
            if let Err(error) = backup_result {
                log::warn!("Project backup after open failed: {error:?}");
                opened.backup_failed = true;
            }
        }
        self.register_opened(db, opened, generation)
    }

    fn register_opened(
        &self,
        db: db::ProjectDb,
        opened: OpenedProjectDto,
        generation: u64,
    ) -> StorageResult<OpenedProjectDto> {
        let entry = Session {
            path: db.path.clone(),
            db: Mutex::new(Some(db)),
            retired: AtomicBool::new(false),
            backup_lock: self.backup_lock(&opened.project_id)?,
            backup_retry: backup::BackupRetry::new(opened.backup_failed),
        };
        let mut sessions = self.sessions()?;
        if sessions.generation != generation {
            return Err(unknown_session());
        }
        sessions.order.push(opened.session.clone());
        sessions
            .by_id
            .insert(opened.session.clone(), Arc::new(entry));
        Ok(opened)
    }

    fn register_published(
        &self,
        destination: &PathReservation<'_>,
        exclusive: bool,
    ) -> StorageResult<OpenedProjectDto> {
        let (db, opened) = restore::open_published(&destination.path).map_err(|error| {
            if exclusive && error.reason == Reason::Exists {
                StorageErrorDto::new(Reason::PathTaken)
            } else {
                error
            }
        })?;
        self.register_opened(db, opened, destination.generation)
    }

    pub fn create(
        &self,
        path: &Path,
        project_id: &str,
        doc_json: &str,
    ) -> StorageResult<OpenedProjectDto> {
        self.create_with_exclusive(path, project_id, doc_json, false)
    }

    pub fn create_with_exclusive(
        &self,
        path: &Path,
        project_id: &str,
        doc_json: &str,
        exclusive: bool,
    ) -> StorageResult<OpenedProjectDto> {
        db::document_header(doc_json)?;
        if project_id.trim().is_empty() {
            return Err(StorageErrorDto::new(Reason::Unknown));
        }
        let destination = self.destination(path, exclusive)?;
        let pending = PendingFile::unique(&destination.path)?;
        {
            let mut conn = db::SqlitePath::new(pending.path())?.open(
                rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE
                    | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX,
            )?;
            schema::initialize(&mut conn, project_id, doc_json)?;
            conn.close()
                .map_err(|(_, error)| StorageErrorDto::from(error))?;
        }
        if exclusive {
            pending.publish_new(&destination.path)?;
        } else {
            pending.publish(&destination.path)?;
        }
        self.register_published(&destination, exclusive)
            .map_err(|error| error.with_published_path(&destination.path))
    }
    pub fn open(&self, path: &Path) -> StorageResult<OpenedProjectDto> {
        let destination = self.reserve_path(absolute(path)?)?;
        self.register(
            db::ProjectDb::open(&destination.path)?,
            destination.generation,
        )
    }
    pub fn save(
        &self,
        session: &str,
        base_rev: i64,
        rev: i64,
        doc_json: &str,
        journal: &[JournalDto],
    ) -> StorageResult<SaveProjectResultDto> {
        let entry = self.session(session)?;
        entry.with_db(|db| {
            db.save(base_rev, rev, doc_json, journal)?;
            let backup_result = (|| {
                let _guard = storage_lock(&entry.backup_lock)?;
                backup::after_save(
                    &self.state.app_data,
                    db,
                    self.state.clock.now(),
                    entry.backup_retry.pending(),
                )
            })();
            Ok(SaveProjectResultDto {
                backup_failed: entry.backup_retry.finish_save(backup_result),
            })
        })
    }
    pub fn save_view(&self, session: &str, view_json: &str) -> StorageResult<()> {
        self.with_session(session, |db| db.save_view(view_json))
    }

    pub fn copy(&self, request: CopyRequest<'_>) -> StorageResult<CopyResultDto> {
        self.with_session(request.session, |source| {
            let destination = if request.exclusive {
                self.destination(request.dest, true)?
            } else {
                self.reserve_path(absolute(request.dest)?)?
            };
            let from_memory = copy::write(source, &destination.path, &request)?;
            let opened = self.register_published(&destination, request.exclusive)?;
            Ok(CopyResultDto {
                opened,
                from_memory,
            })
        })
    }

    pub fn backup_full(&self, session: &str) -> StorageResult<()> {
        let entry = self.session(session)?;
        entry.with_db(|db| {
            let _guard = storage_lock(&entry.backup_lock)?;
            backup::migration(&self.state.app_data, db, self.state.clock.now())
        })
    }

    pub fn backups(&self, project_id: &str) -> StorageResult<Vec<BackupInfoDto>> {
        let lock = self.backup_lock(project_id)?;
        let _guard = storage_lock(&lock)?;
        backup::list(&self.state.app_data, project_id)
    }

    pub fn restore(&self, backup: &Path, destination: &Path) -> StorageResult<OpenedProjectDto> {
        let destination = self.reserve_path(restore::destination(destination)?)?;
        // Coordinate reading a backup with changes to that project's inventory.
        // The restore code still owns validation of the supplied source path.
        let root = self.state.app_data.join("backups");
        let lock = (|| {
            let root = dunce::canonicalize(root).ok()?;
            let backup = dunce::canonicalize(backup).ok()?;
            let mut relative = backup.strip_prefix(root).ok()?.components();
            let project_id = relative.next()?.as_os_str().to_str()?;
            relative.next()?;
            Some(self.backup_lock(project_id))
        })()
        .transpose()?;
        {
            let _guard = lock.as_deref().map(storage_lock).transpose()?;
            restore::write(&self.state.app_data, backup, &destination.path)?;
        }
        self.register_published(&destination, false)
            .map_err(|error| error.with_published_path(&destination.path))
    }

    fn recent_guard(&self) -> StorageResult<MutexGuard<'_, ()>> {
        storage_lock(&self.state.recent_lock)
    }

    pub fn recent_list(&self) -> StorageResult<Vec<RecentDto>> {
        let _guard = self.recent_guard()?;
        recent::list(&self.state.app_data)
    }

    pub fn recent_add(
        &self,
        path: &Path,
        name: &str,
        project_id: &str,
        file_id: Option<&str>,
    ) -> StorageResult<()> {
        let _guard = self.recent_guard()?;
        recent::add(
            &self.state.app_data,
            path,
            name,
            project_id,
            file_id,
            self.state.clock.now(),
        )
    }

    pub fn recent_remove(&self, path: &Path) -> StorageResult<()> {
        let _guard = self.recent_guard()?;
        recent::remove(&self.state.app_data, path)
    }

    pub fn close(&self, session: &str) -> StorageResult<()> {
        let entry = self.session(session)?;
        let mut slot = storage_lock(&entry.db)?;
        if entry.retired.load(Ordering::Acquire) {
            return Err(unknown_session());
        }
        let db = slot.take().ok_or_else(unknown_session)?;
        let db::ProjectDb {
            conn,
            path,
            read_only,
            file_id,
        } = db;
        if let Err((conn, error)) = conn.close() {
            *slot = Some(db::ProjectDb {
                conn,
                path,
                read_only,
                file_id,
            });
            return Err(error.into());
        }
        let mut sessions = self.sessions()?;
        sessions.by_id.remove(session);
        sessions.order.retain(|active| active != session);
        Ok(())
    }

    pub fn release_all(&self) -> StorageResult<()> {
        let _release = storage_lock(&self.state.release_lock)?;
        let retired = {
            let mut sessions = self.sessions()?;
            // Stop old operations from registering sessions after this cleanup.
            sessions.generation += 1;
            sessions.releasing = true;
            sessions.order.clear();
            for entry in sessions.by_id.values() {
                entry.retired.store(true, Ordering::Release);
            }
            std::mem::take(&mut sessions.by_id)
        };

        for entry in retired.into_values() {
            // Finish any work already running and drop the connection even if
            // its normal close failed or previous work poisoned this slot.
            let mut slot = entry.db.lock().unwrap_or_else(|error| error.into_inner());
            let Some(db) = slot.take() else {
                continue;
            };
            if let Err((conn, error)) = db.conn.close() {
                let error = StorageErrorDto::from(error);
                log::warn!("Project close during reload failed: {:?}", error.reason);
                drop(conn);
            }
        }
        self.sessions()?.releasing = false;
        Ok(())
    }
}

#[cfg(all(test, windows))]
mod tests;

#[cfg(test)]
mod publication_tests;
