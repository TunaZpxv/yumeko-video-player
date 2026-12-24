use serde::Serialize;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum YumekoError {
    #[error("libmpv library could not be loaded: {0}")]
    MpvLoad(String),

    #[error("libmpv error ({code}): {message}")]
    MpvApi { code: i32, message: String },

    #[error("Video compositor error: {0}")]
    Compositor(String),

    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Serialization error: {0}")]
    Serde(#[from] serde_json::Error),

    #[error("Invalid argument: {0}")]
    InvalidArg(String),
}

impl Serialize for YumekoError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

pub type YumekoResult<T> = Result<T, YumekoError>;
