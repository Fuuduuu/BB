use super::{backup, sidecars, Reason, StorageErrorDto, StorageResult};
use std::{
    fs, io,
    path::{Path, PathBuf},
};

pub(super) struct PendingFile(pub(super) Option<PathBuf>);

impl PendingFile {
    pub(super) fn unique(destination: &Path) -> StorageResult<Self> {
        let mut path = destination.as_os_str().to_owned();
        path.push(format!(".{}.tmp", uuid::Uuid::new_v4()));
        let path = PathBuf::from(path);
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path)?;
        Ok(Self(Some(path)))
    }

    pub(super) fn path(&self) -> &Path {
        self.0.as_deref().expect("pending file is armed")
    }

    pub(super) fn sync(&self) -> io::Result<()> {
        fs::OpenOptions::new()
            .read(true)
            .write(true)
            .open(self.path())?
            .sync_all()
    }

    pub(super) fn publish(self, destination: &Path) -> StorageResult<()> {
        self.sync()?;
        self.replace(destination, None)
    }

    pub(super) fn publish_new(self, destination: &Path) -> StorageResult<()> {
        self.sync()?;
        self.install_new(destination)
    }

    fn install_new(mut self, destination: &Path) -> StorageResult<()> {
        if sidecars::any(destination)? {
            return Err(StorageErrorDto::new(Reason::PathTaken));
        }
        match backup::install_new(&mut self, destination) {
            Ok(()) => Ok(()),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {
                Err(StorageErrorDto::new(Reason::PathTaken))
            }
            Err(error) => Err(error.into()),
        }
    }

    pub(super) fn publish_confirmed(self, destination: &Path, token: &str) -> StorageResult<()> {
        self.sync()?;
        let confirmed = match fs::File::open(destination) {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::NotFound => {
                return self.install_new(destination)
            }
            Err(error) => return Err(error.into()),
        };
        let metadata = confirmed.metadata()?;
        if !metadata.is_file() {
            return Err(StorageErrorDto::new(Reason::PathTaken));
        }
        let approved = FileMarker::from_open_file(&confirmed, &metadata)?;
        if approved.token() != token {
            return Err(StorageErrorDto::new(Reason::PathTaken));
        }
        if approved.identity.is_none() {
            log::warn!(
                "Replacement uses size and modification time because file identity is unavailable"
            );
        }
        require_same_file(destination, &approved)?;
        if metadata.permissions().readonly() {
            return Err(StorageErrorDto::new(Reason::ReadOnly));
        }
        self.replace(destination, Some((confirmed, approved)))
    }

    fn replace(
        mut self,
        destination: &Path,
        confirmed: Option<(fs::File, FileMarker)>,
    ) -> StorageResult<()> {
        let recovered = sidecars::recover_for_replace(destination)?;
        sidecars::with_parked(destination, || {
            sidecars::require_no_recovery_data(destination)?;
            if let Some((file, approved)) = confirmed {
                // Rollback may update the agreed file's size and modification time.
                let expected = if recovered {
                    FileMarker::from_metadata(&file.metadata()?, approved.identity)?
                } else {
                    approved
                };
                drop(file);
                require_same_file(destination, &expected)?;
            }
            replace_file(self.path(), destination)
        })?;
        // After rename, this operation no longer owns the temporary path.
        self.0 = None;
        Ok(())
    }
}

type FileIdentity = (u64, u64);

#[derive(PartialEq, Eq)]
struct FileMarker {
    len: u64,
    modified: std::time::SystemTime,
    identity: Option<FileIdentity>,
}

impl FileMarker {
    fn from_metadata(metadata: &fs::Metadata, identity: Option<FileIdentity>) -> io::Result<Self> {
        Ok(Self {
            len: metadata.len(),
            modified: metadata.modified()?,
            identity,
        })
    }

    fn from_open_file(file: &fs::File, metadata: &fs::Metadata) -> io::Result<Self> {
        Self::from_metadata(metadata, open_file_identity(file, metadata))
    }

    fn token(&self) -> String {
        let marker = format!("file:{}:{:?}", self.len, self.modified);
        match self.identity {
            Some((volume, index)) => format!("{marker}:{volume}:{index}"),
            None => marker,
        }
    }
}

#[cfg(windows)]
fn open_file_identity(file: &fs::File, _: &fs::Metadata) -> Option<FileIdentity> {
    use std::{mem::MaybeUninit, os::windows::io::AsRawHandle};

    #[repr(C)]
    struct ByHandleFileInformation {
        _attributes: u32,
        _creation_time: [u32; 2],
        _last_access_time: [u32; 2],
        _last_write_time: [u32; 2],
        volume_serial_number: u32,
        _file_size_high: u32,
        _file_size_low: u32,
        _number_of_links: u32,
        file_index_high: u32,
        file_index_low: u32,
    }

    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetFileInformationByHandle(
            handle: std::os::windows::io::RawHandle,
            info: *mut ByHandleFileInformation,
        ) -> i32;
    }

    let mut info = MaybeUninit::uninit();
    // The file keeps the handle valid and the API writes the C struct on success.
    if unsafe { GetFileInformationByHandle(file.as_raw_handle(), info.as_mut_ptr()) } == 0 {
        return None;
    }
    let info = unsafe { info.assume_init() };
    let index = (u64::from(info.file_index_high) << 32) | u64::from(info.file_index_low);
    (index != 0).then_some((u64::from(info.volume_serial_number), index))
}

#[cfg(not(windows))]
fn open_file_identity(_: &fs::File, metadata: &fs::Metadata) -> Option<FileIdentity> {
    metadata_identity(metadata)
}

#[cfg(not(windows))]
fn metadata_identity(metadata: &fs::Metadata) -> Option<FileIdentity> {
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        Some((metadata.dev(), metadata.ino()))
    }
    #[cfg(not(unix))]
    {
        let _ = metadata;
        None
    }
}

#[cfg(windows)]
fn main_file_marker(path: &Path) -> StorageResult<Option<FileMarker>> {
    use std::os::windows::fs::OpenOptionsExt;

    // Query metadata without requiring read access and keep directories distinguishable.
    const FILE_FLAG_BACKUP_SEMANTICS: u32 = 0x0200_0000;
    let file = match fs::OpenOptions::new()
        .access_mode(0)
        .custom_flags(FILE_FLAG_BACKUP_SEMANTICS)
        .open(path)
    {
        Ok(file) => file,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error.into()),
    };
    let metadata = file.metadata()?;
    if !metadata.is_file() {
        return Err(StorageErrorDto::new(Reason::PathTaken));
    }
    Ok(Some(FileMarker::from_open_file(&file, &metadata)?))
}

#[cfg(not(windows))]
fn main_file_marker(path: &Path) -> StorageResult<Option<FileMarker>> {
    match fs::metadata(path) {
        Ok(metadata) if metadata.is_file() => Ok(Some(FileMarker::from_metadata(
            &metadata,
            metadata_identity(&metadata),
        )?)),
        Ok(_) => Err(StorageErrorDto::new(Reason::PathTaken)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.into()),
    }
}

fn require_same_file(path: &Path, confirmed: &FileMarker) -> StorageResult<()> {
    if main_file_marker(path)?.as_ref() == Some(confirmed) {
        Ok(())
    } else {
        Err(StorageErrorDto::new(Reason::PathTaken))
    }
}

pub fn replace_token(path: &Path) -> StorageResult<Option<String>> {
    if let Some(marker) = main_file_marker(path)? {
        return Ok(Some(marker.token()));
    }
    // Record occupancy without granting permission to replace a future main file.
    Ok(sidecars::any(path)?.then(|| "sidecar".to_owned()))
}

fn replace_file(source: &Path, destination: &Path) -> StorageResult<()> {
    #[cfg(test)]
    super::publication_tests::before_replace(destination)?;
    let Err(error) = fs::rename(source, destination) else {
        return Ok(());
    };
    #[cfg(windows)]
    if error.kind() == io::ErrorKind::PermissionDenied {
        use std::os::windows::fs::OpenOptionsExt;

        // MoveFileEx may report access denied when the destination is open
        // without delete sharing. A DELETE-access probe distinguishes the lock.
        const DELETE_ACCESS: u32 = 0x0001_0000;
        const SHARE_ALL: u32 = 0x7;
        if let Err(probe) = fs::OpenOptions::new()
            .access_mode(DELETE_ACCESS)
            .share_mode(SHARE_ALL)
            .open(destination)
        {
            let mapped = StorageErrorDto::from(probe);
            if mapped.reason == Reason::Locked {
                return Err(mapped);
            }
        }
    }
    Err(error.into())
}

impl Drop for PendingFile {
    fn drop(&mut self) {
        if let Some(path) = &self.0 {
            let _ = fs::remove_file(path);
        }
    }
}
