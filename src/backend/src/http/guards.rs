use laravel::auth::RequestGuard;
use laravel::container::singleton;
use laravel::prelude::*;

use crate::models::{PersonalAccessToken, User};

/// `Authorization: Bearer {id}|{secret}`, as issued by `POST /api/v1/login`.
#[singleton]
pub struct ApiTokens;

impl RequestGuard for ApiTokens {
    type User = User;

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
        let Some(plain) = request.bearer_token() else {
            return Ok(None);
        };

        let Some(token) = PersonalAccessToken::find_valid(plain).await? else {
            return Ok(None);
        };

        let user = User::find(token.user_id).await?;

        Ok(user.filter(|user| user.is_active))
    }
}
