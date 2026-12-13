use super::ProjectStore;
use rusqlite::{params, OptionalExtension};

#[path = "photo_orientation.rs"]
mod photo_orientation;

pub struct PhotoResponse {
    pub status: u16,
    pub mime: Option<String>,
    pub bytes: Vec<u8>,
    pub cache_control: &'static str,
}

impl PhotoResponse {
    fn missing() -> Self {
        Self {
            status: 404,
            mime: None,
            bytes: Vec::new(),
            cache_control: "no-store",
        }
    }
}

pub(crate) fn decode_component(encoded: &str) -> Option<String> {
    let mut decoded = Vec::with_capacity(encoded.len());
    let mut bytes = encoded.bytes();
    while let Some(byte) = bytes.next() {
        if byte == b'%' {
            let high = (bytes.next()? as char).to_digit(16)?;
            let low = (bytes.next()? as char).to_digit(16)?;
            decoded.push((high * 16 + low) as u8);
        } else {
            decoded.push(byte);
        }
    }
    String::from_utf8(decoded).ok()
}

fn route(path_and_query: &str) -> Option<(String, String, &str)> {
    let (path, query) = path_and_query.split_once('?')?;
    let variant = match query {
        "v=display" => "display",
        "v=original" => "original",
        _ => return None,
    };
    let mut segments = path.split('/');
    if !segments.next()?.is_empty() || segments.next()? != "photo" {
        return None;
    }
    let session = decode_component(segments.next()?)?;
    let id = decode_component(segments.next()?)?;
    if segments.next().is_some()
        || [&session, &id].iter().any(|part| {
            part.is_empty() || part.contains(['/', '\\', '\0']) || *part == "." || *part == ".."
        })
    {
        return None;
    }
    Some((session, id, variant))
}

impl ProjectStore {
    /// Resolve a protocol path without a WebView, exposing only the latest live
    /// storage session. Closing an unsuccessful new open restores its predecessor.
    pub fn photo_protocol(&self, path_and_query: &str) -> PhotoResponse {
        let Some((session, id, variant)) = route(path_and_query) else {
            return PhotoResponse::missing();
        };
        let Some(entry) = self.latest_session(&session) else {
            return PhotoResponse::missing();
        };
        let Ok(slot) = entry.db.lock() else {
            return PhotoResponse::missing();
        };
        let Some(db) = slot.as_ref() else {
            return PhotoResponse::missing();
        };
        let selected = db.conn.query_row(
            "SELECT mime,bytes FROM photos WHERE id=?1 AND (variant=?2 OR (?2='display' AND variant='original')) ORDER BY CASE WHEN variant=?2 THEN 0 ELSE 1 END LIMIT 1",
            params![id, variant], |row| Ok((row.get::<_, String>(0)?, row.get::<_, Vec<u8>>(1)?)),
        ).optional();
        // The query owns the response bytes. The latest session can have
        // changed during the DB read, which does not hold the session table.
        drop(slot);
        if self.latest_session(&session).is_none() {
            return PhotoResponse::missing();
        }
        match selected {
            Ok(Some((mime, mut bytes))) if matches!(mime.as_str(), "image/jpeg" | "image/png") => {
                if variant == "display" {
                    photo_orientation::neutralize(&mut bytes, &mime);
                }
                PhotoResponse {
                    status: 200,
                    mime: Some(mime),
                    bytes,
                    cache_control: "no-store",
                }
            }
            _ => PhotoResponse::missing(),
        }
    }
}
