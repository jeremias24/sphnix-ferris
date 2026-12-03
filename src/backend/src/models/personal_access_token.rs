use laravel::model::{create, model};
use laravel::str;
use laravel::time::Timestamp;
use sha2::{Digest, Sha256};

use crate::models::User;

/// Bearer tokens for the SPA, shaped like Sanctum's: the client holds `"{id}|{secret}"`,
/// the table holds only a SHA-256 of the secret.
#[model]
pub struct PersonalAccessToken {
    pub id: u64,
    pub user_id: i32,
    pub name: String,
    #[serde(skip)]
    pub token: String,
    pub last_used_at: Option<Timestamp>,
    pub expires_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl PersonalAccessToken {
    /// Issues a token and returns the plain text, which is never stored.
    pub async fn issue(user: &User, expires_at: Option<Timestamp>) -> laravel::Result<String> {
        let secret = str::random(40);

        let token = create!(PersonalAccessToken {
            user_id: user.id,
            name: "spa",
            token: digest(&secret),
            expires_at,
        })
        .await?;

        Ok(format!("{}|{secret}", token.id))
    }

    pub async fn find_valid(plain: &str) -> laravel::Result<Option<Self>> {
        Self::query()
            .filter(Self::token.eq(digest(secret_of(plain))))
            .filter(Self::expires_at.is_null() | Self::expires_at.is_future())
            .first()
            .await
    }

    pub async fn revoke(plain: &str) -> laravel::Result<u64> {
        Self::query()
            .filter(Self::token.eq(digest(secret_of(plain))))
            .delete()
            .await
    }

    pub async fn revoke_others(user: &User, keep: &str) -> laravel::Result<u64> {
        Self::query()
            .filter(Self::user_id.eq(user.id))
            .filter(Self::token.ne(digest(secret_of(keep))))
            .delete()
            .await
    }
}

fn secret_of(plain: &str) -> &str {
    plain.split_once('|').map_or(plain, |(_, secret)| secret)
}

fn digest(secret: &str) -> String {
    hex::encode(Sha256::digest(secret.as_bytes()))
}
