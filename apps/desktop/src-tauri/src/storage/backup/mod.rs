mod inventory;

use self::inventory::{file_dir, full_name, inventory, project_dir, prune, restorable};
use super::copy::vacuum_into;
use super::db::ProjectDb;
use super::{PendingFile, Reason, StorageErrorDto, StorageResult};
use chrono::{DateTime, FixedOffset, SecondsFormat, TimeDelta, Utc};
use rusqlite::OptionalExtension;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::SystemTime;
use ts_rs::TS;

const DOC_BACKUP_INTERVAL_MS: i64 = 1_800_000;
const BACKUP_FULL_KEY: &str = "backup_full";
const BACKUP_DOC_KEY: &str = "backup_doc";

pub(super) struct BackupRetry(AtomicBool);

impl BackupRetry {
    pub(super) fn new(open_failed: bool) -> Self {
        Self(AtomicBool::new(open_failed))
    }

    pub(super) fn pending(&self) -> bool {
        self.0.load(Ordering::Relaxed)
    }

    pub(super) fn finish_save(&self, result: StorageResult<bool>) -> bool {
        let failed = match result {
            Ok(published) => self.pending() && !published,
            Err(error) => {
                log::warn!("Project backup after save failed: {error:?}");
                true
            }
        };
        self.0.store(failed, Ordering::Relaxed);
        failed
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export, export_to = "../../../../packages/adapters/src/bindings/")]
pub enum BackupKind {
    Full,
    Doc,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../../packages/adapters/src/bindings/")]
pub struct BackupInfoDto {
    pub file: String,
    pub file_id: Option<String>,
    pub kind: BackupKind,
    pub at: String,
    pub base: Option<String>,
}

#[derive(Serialize, Deserialize)]
pub(super) struct DocumentBackup {
    pub(super) base: String,
    pub(super) rev: i64,
    pub(super) doc: Value,
    pub(super) view: Option<Value>,
}

pub(super) fn check_photo_originals(
    conn: &rusqlite::Connection,
    doc_json: &str,
) -> StorageResult<()> {
    #[derive(Deserialize)]
    struct PhotoRef {
        id: String,
    }
    #[derive(Deserialize)]
    struct DocumentPhotos {
        #[serde(default)]
        photos: Vec<PhotoRef>,
    }
    let document: DocumentPhotos =
        serde_json::from_str(doc_json).map_err(|_| StorageErrorDto::new(Reason::NotProject))?;
    if document.photos.is_empty() {
        return Ok(());
    }

    let mut has_original =
        conn.prepare("SELECT EXISTS(SELECT 1 FROM photos WHERE id=?1 AND variant='original')")?;
    for photo in document.photos {
        let exists = has_original.query_row([photo.id], |row| row.get::<_, bool>(0))?;
        if !exists {
            return Err(StorageErrorDto::new(Reason::BackupMissingPhoto));
        }
    }
    Ok(())
}

struct BackupFile {
    path: PathBuf,
    name: String,
    kind: BackupKind,
    at: SystemTime,
}

fn meta(db: &ProjectDb, key: &str) -> StorageResult<String> {
    Ok(db
        .conn
        .query_row("SELECT value FROM meta WHERE key=?1", [key], |row| {
            row.get(0)
        })?)
}

fn backup_ref(conn: &rusqlite::Connection, key: &str) -> StorageResult<Option<String>> {
    Ok(conn
        .query_row("SELECT value FROM meta WHERE key=?1", [key], |row| {
            row.get(0)
        })
        .optional()?)
}

fn record_backup(db: &ProjectDb, dir: &Path, kind: BackupKind, name: &str) -> StorageResult<()> {
    let tx = db.conn.unchecked_transaction()?;
    let key = match kind {
        BackupKind::Full => BACKUP_FULL_KEY,
        BackupKind::Doc => BACKUP_DOC_KEY,
    };
    tx.execute(
        "INSERT INTO meta(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        [key, name],
    )?;
    if kind == BackupKind::Full {
        tx.execute("UPDATE meta SET value='0' WHERE key='media_dirty'", [])?;
    }
    tx.commit()?;
    let keep_full = backup_ref(&db.conn, BACKUP_FULL_KEY)?;
    let keep_doc = backup_ref(&db.conn, BACKUP_DOC_KEY)?;
    prune(dir, keep_full.as_deref(), keep_doc.as_deref())
}

fn context(app_data: &Path, db: &ProjectDb) -> StorageResult<(PathBuf, u32)> {
    if db.read_only {
        return Err(StorageErrorDto::new(Reason::ReadOnly));
    }
    let project_id = meta(db, "project_id")?;
    let format = meta(db, "format_version")?
        .parse()
        .map_err(|_| StorageErrorDto::new(Reason::Unknown))?;
    let dir = file_dir(app_data, &project_id, &db.file_id, true)?
        .ok_or_else(|| StorageErrorDto::new(Reason::Missing))?;
    Ok((dir, format))
}

fn full_destination(dir: &Path, format: u32, now: DateTime<FixedOffset>) -> PathBuf {
    dir.join(format!("{}-v{format}.pcbk", now.format("%Y-%m-%d-%H%M%S")))
}

#[cfg(windows)]
pub(super) fn install_new(pending: &mut PendingFile, destination: &Path) -> std::io::Result<()> {
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "kernel32")]
    extern "system" {
        fn MoveFileW(source: *const u16, destination: *const u16) -> i32;
    }

    let source = fs::canonicalize(pending.path())?;
    let filename = destination
        .file_name()
        .ok_or(std::io::ErrorKind::InvalidInput)?;
    let destination = source.with_file_name(filename);
    let wide = |path: &Path| {
        path.as_os_str()
            .encode_wide()
            .chain([0])
            .collect::<Vec<_>>()
    };
    let source = wide(&source);
    let destination = wide(&destination);
    // Both buffers are NUL-terminated and live through the call. MoveFileW
    // renames within this directory and fails if the destination exists.
    if unsafe { MoveFileW(source.as_ptr(), destination.as_ptr()) } == 0 {
        return Err(std::io::Error::last_os_error());
    }
    pending.0 = None;
    Ok(())
}

#[cfg(not(windows))]
pub(super) fn install_new(pending: &mut PendingFile, destination: &Path) -> std::io::Result<()> {
    // A same-directory link installs the completed file without replacing an
    // existing name. PendingFile removes the temporary name on drop.
    fs::hard_link(pending.path(), destination)
}

#[cfg(windows)]
fn install_backup(
    pending: &mut PendingFile,
    destination: &Path,
    mut wait: impl FnMut(std::time::Duration),
) -> std::io::Result<()> {
    let mut delays_ms = [20, 40, 80].into_iter();
    loop {
        match install_new(pending, destination) {
            // ERROR_SHARING_VIOLATION or ERROR_LOCK_VIOLATION during publication.
            Err(error) if matches!(error.raw_os_error(), Some(32 | 33)) => {
                let Some(delay) = delays_ms.next() else {
                    return Err(error);
                };
                wait(std::time::Duration::from_millis(delay));
            }
            result => return result,
        }
    }
}

fn publish(
    mut pending: PendingFile,
    destination: &Path,
    now: DateTime<FixedOffset>,
) -> StorageResult<bool> {
    let file = fs::OpenOptions::new().write(true).open(pending.path())?;
    file.set_modified(SystemTime::from(now))?;
    file.sync_all()?;
    drop(file);
    #[cfg(windows)]
    let installed = install_backup(&mut pending, destination, std::thread::sleep);
    #[cfg(not(windows))]
    let installed = install_new(&mut pending, destination);
    match installed {
        Ok(()) => Ok(true),
        Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => Ok(false),
        Err(error) => Err(error.into()),
    }
}

fn write_full(
    db: &ProjectDb,
    destination: &Path,
    now: DateTime<FixedOffset>,
) -> StorageResult<bool> {
    if destination.exists() {
        return Ok(false);
    }
    let pending = PendingFile::unique(destination)?;
    vacuum_into(db, pending.path())?;
    publish(pending, destination, now)
}

pub(super) fn daily(
    app_data: &Path,
    db: &ProjectDb,
    now: DateTime<FixedOffset>,
) -> StorageResult<()> {
    let (dir, format) = context(app_data, db)?;
    let already_backed_up = inventory(&dir)?.iter().any(|file| {
        let Some((named_date, version)) = full_name(&file.name) else {
            return false;
        };
        // Date-only legacy names identify their day. New names may be advanced
        // past midnight to avoid a collision, but publication keeps the actual time.
        let day = if file.name.get(10..12) == Some("-v") {
            named_date
        } else {
            DateTime::<Utc>::from(file.at)
                .with_timezone(now.offset())
                .date_naive()
        };
        version == format && day == now.date_naive()
    });
    if already_backed_up {
        return Ok(());
    }
    write_next_full(db, &dir, format, now)?;
    Ok(())
}

pub(super) fn migration(
    app_data: &Path,
    db: &ProjectDb,
    now: DateTime<FixedOffset>,
) -> StorageResult<()> {
    let (dir, format) = context(app_data, db)?;
    write_next_full(db, &dir, format, now)?;
    Ok(())
}

fn write_next_full(
    db: &ProjectDb,
    dir: &Path,
    format: u32,
    now: DateTime<FixedOffset>,
) -> StorageResult<String> {
    let mut filename_time = now;
    loop {
        let destination = full_destination(dir, format, filename_time);
        let name = destination
            .file_name()
            .and_then(|name| name.to_str())
            .ok_or_else(|| StorageErrorDto::new(Reason::Unknown))?;
        if write_full(db, &destination, now)? {
            record_backup(db, dir, BackupKind::Full, name)?;
            return Ok(name.to_owned());
        }
        // A daily or migration backup may already occupy this second. Keep
        // the actual creation time in metadata and find the next free name.
        filename_time = filename_time
            .checked_add_signed(TimeDelta::seconds(1))
            .ok_or_else(|| StorageErrorDto::new(Reason::Unknown))?;
    }
}

pub(super) fn after_save(
    app_data: &Path,
    db: &ProjectDb,
    now: DateTime<FixedOffset>,
    retry: bool,
) -> StorageResult<bool> {
    let (dir, format) = context(app_data, db)?;
    let files = inventory(&dir)?;
    let full = backup_ref(&db.conn, BACKUP_FULL_KEY)?;
    let needs_initial_full = full.is_none() || files.is_empty();
    let dirty = meta(db, "media_dirty")? == "1";
    let existing = full.filter(|name| {
        files.iter().any(|file| {
            file.name == *name && full_name(name).is_some_and(|(_, version)| version == format)
        })
    });
    let (base, wrote_full) = match existing.filter(|_| !dirty) {
        Some(full) => (full, false),
        None => {
            let full = write_next_full(db, &dir, format, now)?;
            if !retry && (dirty || needs_initial_full) {
                return Ok(true);
            }
            (full, true)
        }
    };
    if !retry {
        let doc_ref = backup_ref(&db.conn, BACKUP_DOC_KEY)?;
        let last = files.iter().find(|file| {
            file.kind == BackupKind::Doc && doc_ref.as_deref() == Some(file.name.as_str())
        });
        if let Some(last) = last {
            let elapsed = now.signed_duration_since(DateTime::<Utc>::from(last.at));
            if (TimeDelta::zero()..TimeDelta::milliseconds(DOC_BACKUP_INTERVAL_MS))
                .contains(&elapsed)
            {
                return Ok(wrote_full);
            }
        }
    }
    let name = format!("{}.doc.json", now.format("%Y%m%d-%H%M%S"));
    let destination = dir.join(&name);
    if destination.exists() {
        // The local clock can revisit the same second during a DST transition.
        return Ok(false);
    }
    let (doc, rev): (String, i64) =
        db.conn
            .query_row("SELECT json,rev FROM document WHERE id=1", [], |row| {
                Ok((row.get(0)?, row.get(1)?))
            })?;
    let view: Option<String> = db
        .conn
        .query_row("SELECT json FROM view WHERE id=1", [], |row| row.get(0))
        .optional()?;
    let parse =
        |json: &str| serde_json::from_str(json).map_err(|_| StorageErrorDto::new(Reason::Unknown));
    let snapshot = DocumentBackup {
        base,
        rev,
        doc: parse(&doc)?,
        view: view.as_deref().map(parse).transpose()?,
    };
    let pending = PendingFile::unique(&destination)?;
    serde_json::to_writer(
        fs::OpenOptions::new().write(true).open(pending.path())?,
        &snapshot,
    )
    .map_err(|error| {
        error
            .io_error_kind()
            .map(|kind| StorageErrorDto::from(std::io::Error::from(kind)))
            .unwrap_or_else(|| StorageErrorDto::new(Reason::Unknown))
    })?;
    let published = publish(pending, &destination, now)?;
    if published {
        record_backup(db, &dir, BackupKind::Doc, &name)?;
    }
    Ok(published)
}

pub(super) fn list(app_data: &Path, project_id: &str) -> StorageResult<Vec<BackupInfoDto>> {
    let Some(dir) = project_dir(app_data, project_id, false)? else {
        return Ok(Vec::new());
    };
    let mut groups = vec![(dir.clone(), None)];
    for entry in fs::read_dir(&dir)? {
        let entry = entry?;
        if !entry.file_type()?.is_dir() {
            continue;
        }
        let Ok(id) = entry.file_name().into_string() else {
            continue;
        };
        if let Some(group) = file_dir(app_data, project_id, &id, false)? {
            groups.push((group, Some(id)));
        }
    }
    let mut result = Vec::new();
    for (dir, file_id) in groups {
        result.extend(list_group(&dir, file_id)?);
    }
    result.sort_by(|a, b| b.at.cmp(&a.at).then_with(|| b.file.cmp(&a.file)));
    Ok(result)
}

fn list_group(dir: &Path, file_id: Option<String>) -> StorageResult<Vec<BackupInfoDto>> {
    restorable(&inventory(dir)?)?
        .into_iter()
        .map(|(file, base)| {
            Ok(BackupInfoDto {
                file: super::display_path(&file.path)?,
                file_id: file_id.clone(),
                kind: file.kind,
                at: DateTime::<Utc>::from(file.at).to_rfc3339_opts(SecondsFormat::Millis, true),
                base,
            })
        })
        .collect()
}

#[cfg(test)]
mod tests;
