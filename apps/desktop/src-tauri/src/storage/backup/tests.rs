use super::*;

#[test]
fn backup_publication_does_not_replace_an_existing_file() {
    let dir = tempfile::tempdir().unwrap();
    let now = DateTime::parse_from_rfc3339("2026-11-09T08:00:00+02:00").unwrap();
    let destination = full_destination(dir.path(), 1, now);
    let pending = PendingFile::unique(&destination).unwrap();
    fs::write(pending.path(), b"new backup").unwrap();
    // Another writer can publish after this operation created its .tmp.
    fs::write(&destination, b"first backup").unwrap();
    assert!(!publish(pending, &destination, now).unwrap());
    assert_eq!(fs::read(&destination).unwrap(), b"first backup");
}

#[cfg(windows)]
#[test]
fn backup_publish_retries_transient_windows_lock() {
    use crate::storage::{JournalDto, ProjectStore, SystemClock};
    use std::{os::windows::fs::OpenOptionsExt, sync::Arc};

    let dir = tempfile::tempdir().unwrap();
    let source = dir.path().join("source.pcbk");
    let store = ProjectStore::new(dir.path().join("app-data"), Arc::new(SystemClock));
    let created = store
        .create(
            &source,
            "synthetic-project",
            r#"{"format_version":1,"rev":0}"#,
        )
        .unwrap();
    store.close(&created.session).unwrap();
    let opened = store.open(&source).unwrap();
    let old = store.backups("synthetic-project").unwrap().remove(0);
    let before = fs::read(&old.file).unwrap();
    let journal = JournalDto {
        at: old.at.clone(),
        kind: "command".into(),
        command_id: "project.rename".into(),
        request_id: None,
        source: "user".into(),
        summary: "one save".into(),
    };
    store
        .save(
            &opened.session,
            0,
            1,
            r#"{"format_version":1,"rev":1}"#,
            &[journal],
        )
        .unwrap();
    store.close(&opened.session).unwrap();

    for release_on_retry in [true, false] {
        let dest = dir.path().join(if release_on_retry {
            "transient.pcbk"
        } else {
            "persistent.pcbk"
        });
        let mut pending = PendingFile::unique(&dest).unwrap();
        fs::copy(&source, pending.path()).unwrap();
        // FILE_SHARE_READ | FILE_SHARE_WRITE deliberately withholds FILE_SHARE_DELETE.
        let mut lock = Some(
            fs::File::options()
                .read(true)
                .share_mode(3)
                .open(pending.path())
                .unwrap(),
        );
        let mut waits = Vec::new();
        let result = install_backup(&mut pending, &dest, |delay| {
            waits.push(delay.as_millis());
            if release_on_retry {
                drop(lock.take());
            }
        });
        if release_on_retry {
            result.unwrap();
            assert_eq!(waits, [20]);
            assert_eq!(fs::read(&dest).unwrap(), fs::read(&source).unwrap());
        } else {
            assert_eq!(result.unwrap_err().raw_os_error(), Some(32));
            assert_eq!(waits, [20, 40, 80]);
            assert!(!dest.exists());
        }
        drop(lock);
    }
    assert_eq!(fs::read(&old.file).unwrap(), before);
    let db = ProjectDb::open(&source).unwrap();
    let saved: (i64, i64) = db
        .conn
        .query_row(
            "SELECT rev,(SELECT COUNT(*) FROM journal) FROM document WHERE id=1",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .unwrap();
    assert_eq!(saved, (1, 1));
}
