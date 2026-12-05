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
    sync::{Arc, Mutex, MutexGuard},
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

pub struct ProjectStore {
    sessions: Mutex<HashMap<String, db::ProjectDb>>,
    session_order: Mutex<Vec<String>>,
    app_data: PathBuf,
    clock: Arc<dyn Clock + Send + Sync>,
    recent_lock: Mutex<()>,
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
            sessions: Mutex::new(HashMap::new()),
            session_order: Mutex::new(Vec::new()),
            app_data,
            clock,
            recent_lock: Mutex::new(()),
        }
    }

    fn sessions(&self) -> StorageResult<MutexGuard<'_, HashMap<String, db::ProjectDb>>> {
        self.sessions
            .lock()
            .map_err(|_| StorageErrorDto::new(Reason::Unknown))
    }

    fn available_path(
        path: &Path,
        sessions: &HashMap<String, db::ProjectDb>,
    ) -> StorageResult<PathBuf> {
        let path = absolute(path)?;
        if sessions.values().any(|db| db.path == path) {
            return Err(StorageErrorDto::new(Reason::Locked));
        }
        Ok(path)
    }

    fn destination(
        path: &Path,
        sessions: &HashMap<String, db::ProjectDb>,
        exclusive: bool,
    ) -> StorageResult<PathBuf> {
        let path = Self::available_path(path, sessions).map_err(|error| {
            if exclusive && error.reason == Reason::Locked {
                StorageErrorDto::new(Reason::PathTaken)
            } else {
                error
            }
        })?;
        if exclusive {
            if sidecars::occupied(&path)? {
                return Err(StorageErrorDto::new(Reason::PathTaken));
            }
            return Ok(path);
        }
        match fs::metadata(&path) {
            Ok(metadata) if metadata.permissions().readonly() => {
                return Err(StorageErrorDto::new(Reason::ReadOnly));
            }
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => return Err(error.into()),
            _ => {}
        }
        Ok(path)
    }

    fn register(
        &self,
        sessions: &mut HashMap<String, db::ProjectDb>,
        db: db::ProjectDb,
        daily_backup: bool,
    ) -> StorageResult<OpenedProjectDto> {
        let opened = db.describe(uuid::Uuid::new_v4().to_string())?;
        if daily_backup && !db.read_only {
            if let Err(error) = backup::daily(&self.app_data, &db, self.clock.now()) {
                log::warn!("Project backup after open failed: {error:?}");
            }
        }
        self.register_opened(sessions, db, opened)
    }

    fn register_opened(
        &self,
        sessions: &mut HashMap<String, db::ProjectDb>,
        db: db::ProjectDb,
        opened: OpenedProjectDto,
    ) -> StorageResult<OpenedProjectDto> {
        self.session_order
            .lock()
            .map_err(|_| StorageErrorDto::new(Reason::Unknown))?
            .push(opened.session.clone());
        sessions.insert(opened.session.clone(), db);
        Ok(opened)
    }

    fn register_published(
        &self,
        sessions: &mut HashMap<String, db::ProjectDb>,
        path: &Path,
        exclusive: bool,
    ) -> StorageResult<OpenedProjectDto> {
        let (db, opened) = restore::open_published(path).map_err(|error| {
            if exclusive && error.reason == Reason::Exists {
                StorageErrorDto::new(Reason::PathTaken)
            } else {
                error
            }
        })?;
        self.register_opened(sessions, db, opened)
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
        let mut sessions = self.sessions()?;
        let path = Self::destination(path, &sessions, exclusive)?;
        let pending = PendingFile::unique(&path)?;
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
            pending.publish_new(&path)?;
        } else {
            pending.publish(&path)?;
        }
        self.register_published(&mut sessions, &path, exclusive)
    }
    pub fn open(&self, path: &Path) -> StorageResult<OpenedProjectDto> {
        let mut sessions = self.sessions()?;
        let path = Self::available_path(path, &sessions)?;
        self.register(&mut sessions, db::ProjectDb::open(&path)?, true)
    }
    pub fn save(
        &self,
        session: &str,
        base_rev: i64,
        rev: i64,
        doc_json: &str,
        journal: &[JournalDto],
    ) -> StorageResult<()> {
        let mut sessions = self.sessions()?;
        let db = sessions
            .get_mut(session)
            .ok_or_else(|| StorageErrorDto::new(Reason::Unknown))?;
        db.save(base_rev, rev, doc_json, journal)?;
        if let Err(error) = backup::after_save(&self.app_data, db, self.clock.now()) {
            log::warn!("Project backup after save failed: {error:?}");
        }
        Ok(())
    }
    pub fn save_view(&self, session: &str, view_json: &str) -> StorageResult<()> {
        self.sessions()?
            .get_mut(session)
            .ok_or_else(|| StorageErrorDto::new(Reason::Unknown))?
            .save_view(view_json)
    }

    pub fn copy(&self, request: CopyRequest<'_>) -> StorageResult<CopyResultDto> {
        let mut sessions = self.sessions()?;
        let source = sessions
            .get(request.session)
            .ok_or_else(|| StorageErrorDto::new(Reason::Unknown))?;
        let destination = if request.exclusive {
            Self::destination(request.dest, &sessions, true)?
        } else {
            Self::available_path(request.dest, &sessions)?
        };
        let from_memory = copy::write(source, &destination, &request)?;
        let opened = self.register_published(&mut sessions, &destination, request.exclusive)?;
        Ok(CopyResultDto {
            opened,
            from_memory,
        })
    }

    pub fn backup_full(&self, session: &str) -> StorageResult<()> {
        let sessions = self.sessions()?;
        let db = sessions
            .get(session)
            .ok_or_else(|| StorageErrorDto::new(Reason::Unknown))?;
        backup::migration(&self.app_data, db, self.clock.now())
    }

    pub fn backups(&self, project_id: &str) -> StorageResult<Vec<BackupInfoDto>> {
        let _sessions = self.sessions()?;
        backup::list(&self.app_data, project_id)
    }

    pub fn restore(&self, backup: &Path, destination: &Path) -> StorageResult<OpenedProjectDto> {
        let mut sessions = self.sessions()?;
        let destination = restore::destination(destination)?;
        if sessions.values().any(|db| db.path == destination) {
            return Err(StorageErrorDto::new(Reason::Locked));
        }
        restore::write(&self.app_data, backup, &destination)?;
        self.register_published(&mut sessions, &destination, false)
    }

    fn recent_guard(&self) -> StorageResult<MutexGuard<'_, ()>> {
        self.recent_lock
            .lock()
            .map_err(|_| StorageErrorDto::new(Reason::Unknown))
    }

    pub fn recent_list(&self) -> StorageResult<Vec<RecentDto>> {
        let _guard = self.recent_guard()?;
        recent::list(&self.app_data)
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
            &self.app_data,
            path,
            name,
            project_id,
            file_id,
            self.clock.now(),
        )
    }

    pub fn recent_remove(&self, path: &Path) -> StorageResult<()> {
        let _guard = self.recent_guard()?;
        recent::remove(&self.app_data, path)
    }

    pub fn close(&self, session: &str) -> StorageResult<()> {
        let mut sessions = self.sessions()?;
        let db = sessions
            .remove(session)
            .ok_or_else(|| StorageErrorDto::new(Reason::Unknown))?;
        let db::ProjectDb {
            conn,
            path,
            read_only,
            file_id,
        } = db;
        if let Err((conn, error)) = conn.close() {
            sessions.insert(
                session.to_owned(),
                db::ProjectDb {
                    conn,
                    path,
                    read_only,
                    file_id,
                },
            );
            return Err(error.into());
        }
        self.session_order
            .lock()
            .map_err(|_| StorageErrorDto::new(Reason::Unknown))?
            .retain(|active| active != session);
        Ok(())
    }
}

#[cfg(all(test, windows))]
mod tests;

#[cfg(test)]
mod publication_tests;
