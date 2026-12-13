use super::*;
use std::{cell::Cell, process::Command, rc::Rc};

#[path = "../../tests/support/hot_journal.rs"]
mod hot_journal;

const SIDE_SUFFIXES: [&str; 3] = ["-journal", "-wal", "-shm"];
const REPLACE_CHILD_PATH: &str = "PCBK_KILLED_REPLACE_CHILD_PATH";
const REPLACE_CHILD_EXIT: i32 = 73;
type ReplaceHook = Box<dyn FnOnce(&Path) -> StorageResult<()>>;
thread_local! {
    static BEFORE_REPLACE: std::cell::RefCell<Option<ReplaceHook>> = const {
        std::cell::RefCell::new(None)
    };
}

pub(super) fn before_replace(destination: &Path) -> StorageResult<()> {
    match BEFORE_REPLACE.take() {
        Some(hook) => hook(destination),
        None => Ok(()),
    }
}

fn sidecar(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(suffix);
    name.into()
}

fn document(name: &str) -> String {
    serde_json::json!({ "format_version": 1, "rev": 0, "name": name }).to_string()
}

fn create_closed(store: &ProjectStore, path: &Path, id: &str, name: &str) -> String {
    let created = store.create(path, id, &document(name)).unwrap();
    store.close(&created.session).unwrap();
    created.file_id
}

fn assert_reopened(store: &ProjectStore, path: &Path, id: &str, file_id: &str, name: &str) {
    let reopened = store.open(path).unwrap();
    let actual: serde_json::Value = serde_json::from_str(&reopened.doc_json).unwrap();
    eprintln!(
        "reopened {}: project_id={}, file_id={}, name={}",
        path.file_name().unwrap().to_string_lossy(),
        reopened.project_id,
        reopened.file_id,
        actual["name"]
    );
    assert_eq!(reopened.project_id, id);
    assert_eq!(reopened.file_id, file_id);
    assert_eq!(actual["name"], name);
    store.close(&reopened.session).unwrap();
}

fn assert_no_parked_files(directory: &Path) {
    for entry in fs::read_dir(directory).unwrap() {
        let name = entry.unwrap().file_name();
        let name = name.to_string_lossy();
        assert!(
            !name.ends_with(".replaced") && !name.ends_with(".tmp"),
            "{name}"
        );
    }
}

#[test]
fn create_replace_ignores_stale_journal_of_replaced_file() {
    let dir = tempfile::tempdir().unwrap();
    let store = ProjectStore::new(dir.path().join("app-data"), Arc::new(SystemClock));
    let target = dir.path().join("replace.pcbk");
    let bystander = dir.path().join("bystander.pcbk");
    let old_id = create_closed(&store, &target, "project-a", "Original A");
    let other_id = create_closed(&store, &bystander, "project-c", "Independent C");
    hot_journal::leave_hot_journal(&target);
    for suffix in ["-wal", "-shm"] {
        fs::write(sidecar(&target, suffix), suffix.as_bytes()).unwrap();
    }

    let created = store
        .create(&target, "project-b", &document("Replacement B"))
        .unwrap();
    assert_ne!(created.file_id, old_id);
    store.close(&created.session).unwrap();
    assert_reopened(
        &store,
        &target,
        "project-b",
        &created.file_id,
        "Replacement B",
    );
    assert_reopened(&store, &bystander, "project-c", &other_id, "Independent C");
    assert!(SIDE_SUFFIXES
        .iter()
        .all(|suffix| !sidecar(&target, suffix).exists()));
    assert_no_parked_files(dir.path());
}

#[test]
fn killed_replace_reopens_last_committed_version() {
    if let Some(path) = std::env::var_os(REPLACE_CHILD_PATH) {
        let target = PathBuf::from(path);
        let store = ProjectStore::new(
            target.with_file_name("child-app-data"),
            Arc::new(SystemClock),
        );
        BEFORE_REPLACE.with(|slot| {
            slot.replace(Some(Box::new(|_| std::process::exit(REPLACE_CHILD_EXIT))));
        });
        store
            .create(&target, "project-b", &document("Replacement B"))
            .unwrap();
        panic!("replacement child did not exit in the before_replace hook");
    }

    let dir = tempfile::tempdir().unwrap();
    let store = ProjectStore::new(dir.path().join("app-data"), Arc::new(SystemClock));
    let target = dir.path().join("interrupted.pcbk");
    let old_id = create_closed(&store, &target, "project-a", "Original A");
    hot_journal::leave_hot_journal(&target);

    let (_, module) = module_path!().split_once("::").unwrap();
    let child = Command::new(std::env::current_exe().unwrap())
        .args([
            "--exact",
            &format!("{module}::killed_replace_reopens_last_committed_version"),
            "--nocapture",
        ])
        .env(REPLACE_CHILD_PATH, &target)
        .output()
        .expect("start the interrupted replacement child");
    assert_eq!(
        child.status.code(),
        Some(REPLACE_CHILD_EXIT),
        "child did not exit in before_replace: {}{}",
        String::from_utf8_lossy(&child.stdout),
        String::from_utf8_lossy(&child.stderr)
    );
    assert_reopened(&store, &target, "project-a", &old_id, "Original A");
}

#[test]
fn failed_replace_keeps_last_committed_version() {
    let dir = tempfile::tempdir().unwrap();
    let store = ProjectStore::new(dir.path().join("app-data"), Arc::new(SystemClock));
    let target = dir.path().join("restore-on-failure.pcbk");
    let bystander = dir.path().join("bystander.pcbk");
    let old_id = create_closed(&store, &target, "project-a", "Original A");
    let other_id = create_closed(&store, &bystander, "project-c", "Independent C");
    hot_journal::leave_hot_journal(&target);
    let attempted_replace = Rc::new(Cell::new(false));
    BEFORE_REPLACE.with(|slot| {
        let attempted_replace = Rc::clone(&attempted_replace);
        slot.replace(Some(Box::new(move |path| {
            assert!(!sidecar(path, "-journal").exists());
            attempted_replace.set(true);
            Err(StorageErrorDto::new(Reason::Locked))
        })));
    });
    let error = store
        .create(&target, "project-b", &document("Replacement B"))
        .unwrap_err();
    assert_eq!(error.reason, Reason::Locked);
    assert!(attempted_replace.get());
    assert_no_parked_files(dir.path());
    assert!(
        !sidecar(&target, "-journal").exists(),
        "SQLite must recover the hot journal before the failed replacement"
    );
    assert_reopened(&store, &target, "project-a", &old_id, "Original A");
    assert_reopened(&store, &bystander, "project-c", &other_id, "Independent C");
}

#[test]
fn confirmed_replace_refuses_changed_destination() {
    let dir = tempfile::tempdir().unwrap();
    let store = ProjectStore::new(dir.path().join("app-data"), Arc::new(SystemClock));
    let target = dir.path().join("changed.pcbk");
    let source_path = dir.path().join("source.pcbk");
    create_closed(&store, &target, "project-a", "Original A");
    let original_token = replace_token(&target).unwrap().unwrap();
    let source = store
        .create(&source_path, "project-b", &document("Copy source B"))
        .unwrap();
    let other = store
        .create(
            &target,
            "project-c",
            &serde_json::json!({
                "format_version": 1,
                "rev": 0,
                "name": "Independent C",
                "padding": "x".repeat(16384),
            })
            .to_string(),
        )
        .unwrap();
    store.close(&other.session).unwrap();

    let replacement = || CopyRequest {
        session: &source.session,
        dest: &target,
        project_id: &source.project_id,
        copied_from_project_id: None,
        exclusive: false,
        replace_token: None,
        doc_json: &source.doc_json,
        rev: 0,
        view_json: None,
        journal: &[],
    };
    let error = store
        .copy(CopyRequest {
            replace_token: Some(&original_token),
            ..replacement()
        })
        .unwrap_err();
    assert_eq!(error.reason, Reason::PathTaken);
    assert_reopened(
        &store,
        &target,
        "project-c",
        &other.file_id,
        "Independent C",
    );
    let current_token = replace_token(&target).unwrap().unwrap();
    assert_ne!(current_token, original_token);

    let copied = store
        .copy(CopyRequest {
            replace_token: Some(&current_token),
            ..replacement()
        })
        .unwrap()
        .opened;
    store.close(&copied.session).unwrap();
    store.close(&source.session).unwrap();
    assert_reopened(
        &store,
        &target,
        "project-b",
        &copied.file_id,
        "Copy source B",
    );
    assert_no_parked_files(dir.path());
}

#[test]
fn exclusive_publish_treats_sidecar_as_taken() {
    let dir = tempfile::tempdir().unwrap();
    let store = ProjectStore::new(dir.path().join("app-data"), Arc::new(SystemClock));
    let bystander = dir.path().join("bystander.pcbk");
    let other_id = create_closed(&store, &bystander, "project-c", "Independent C");
    let source = store
        .create(
            &dir.path().join("source.pcbk"),
            "project-b",
            &document("Copy source B"),
        )
        .unwrap();
    for suffix in SIDE_SUFFIXES {
        let stem = suffix.trim_start_matches('-');
        let target = dir.path().join(format!("{stem}.pcbk"));
        let orphan = sidecar(&target, suffix);
        if suffix == "-journal" {
            create_closed(&store, &target, "project-a", "Unrelated journal A");
            hot_journal::leave_hot_journal(&target);
            fs::remove_file(&target).unwrap();
        } else {
            fs::write(&orphan, suffix.as_bytes()).unwrap();
        }
        let before = fs::read(&orphan).unwrap();
        let next_path = crate::desktop_paths::available_project_path(dir.path(), stem).unwrap();

        let attempted =
            store.create_with_exclusive(&target, "project-b", &document("New exclusive B"), true);
        assert_eq!(attempted.unwrap_err().reason, Reason::PathTaken, "{suffix}");
        let copy = store.copy(CopyRequest {
            session: &source.session,
            dest: &target,
            project_id: &source.project_id,
            copied_from_project_id: None,
            exclusive: true,
            replace_token: None,
            doc_json: &source.doc_json,
            rev: 0,
            view_json: None,
            journal: &[],
        });
        assert_eq!(copy.unwrap_err().reason, Reason::PathTaken, "{suffix}");
        assert_eq!(
            next_path.file_name().unwrap(),
            format!("{stem} (2).pcbk").as_str()
        );
        assert!(!target.exists(), "occupied main file must remain absent");
        assert!(
            fs::read(&orphan).unwrap() == before,
            "orphan sidecar changed"
        );
        let created = store
            .create_with_exclusive(&next_path, "project-b", &document("New exclusive B"), true)
            .unwrap();
        store.close(&created.session).unwrap();
        assert_reopened(
            &store,
            &next_path,
            "project-b",
            &created.file_id,
            "New exclusive B",
        );
    }
    store.close(&source.session).unwrap();
    assert_reopened(&store, &bystander, "project-c", &other_id, "Independent C");
    assert_no_parked_files(dir.path());
}

#[cfg(windows)]
#[test]
fn confirmed_replace_closes_target_before_publish() {
    use std::os::windows::fs::OpenOptionsExt;

    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("target.pcbk");
    fs::write(&target, b"before").unwrap();
    let token = replace_token(&target).unwrap().unwrap();

    let pending = PendingFile::unique(&target).unwrap();
    fs::write(pending.path(), b"after").unwrap();
    BEFORE_REPLACE.with(|slot| {
        slot.replace(Some(Box::new(|path| {
            fs::OpenOptions::new().read(true).share_mode(0).open(path)?;
            Ok(())
        })));
    });
    let outcome = pending.publish_confirmed(&target, &token);
    let bytes = fs::read(&target).unwrap();
    if outcome.is_err() {
        assert_eq!(bytes, b"before");
    }
    outcome.expect("confirmation handle must be closed before exclusive open in publish hook");
    assert_eq!(bytes, b"after");
    assert_no_parked_files(dir.path());

    let token = replace_token(&target).unwrap().unwrap();
    let pending = PendingFile::unique(&target).unwrap();
    fs::write(pending.path(), b"unpublished").unwrap();
    BEFORE_REPLACE.with(|slot| {
        slot.replace(Some(Box::new(|_| {
            Err(StorageErrorDto::new(Reason::Locked))
        })));
    });
    assert_eq!(
        pending
            .publish_confirmed(&target, &token)
            .unwrap_err()
            .reason,
        Reason::Locked
    );
    assert_eq!(fs::read(&target).unwrap(), b"after");
    assert_no_parked_files(dir.path());
}

#[cfg(any(windows, unix))]
#[test]
fn confirmed_replace_rejects_changed_file_identity() {
    let dir = tempfile::tempdir().unwrap();
    let target = dir.path().join("target.pcbk");
    let other = dir.path().join("new-target.pcbk");
    fs::write(&target, b"first").unwrap();
    let original = fs::metadata(&target).unwrap();
    let token = replace_token(&target).unwrap().unwrap();
    fs::write(&other, b"other").unwrap();
    fs::File::options()
        .write(true)
        .open(&other)
        .unwrap()
        .set_modified(original.modified().unwrap())
        .unwrap();
    fs::rename(&other, &target).unwrap();
    let replacement = fs::metadata(&target).unwrap();
    assert_eq!(replacement.len(), original.len());
    assert_eq!(
        replacement.modified().unwrap(),
        original.modified().unwrap()
    );

    let shm = sidecar(&target, "-shm");
    fs::write(&shm, b"replacement SHM").unwrap();
    let pending = PendingFile::unique(&target).unwrap();
    fs::write(pending.path(), b"copy data").unwrap();
    let error = pending.publish_confirmed(&target, &token).unwrap_err();
    assert_eq!(error.reason, Reason::PathTaken);
    assert_eq!(fs::read(&target).unwrap(), b"other");
    assert_eq!(fs::read(&shm).unwrap(), b"replacement SHM");
    assert_no_parked_files(dir.path());
}
