use laravel::auth::Authenticated;
use laravel::hash::Password;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::{ValidRequest, invalid};
use serde_json::{Value, json};

use crate::models::{PersonalAccessToken, User, hash_password};

/// The new password follows the app-wide `PasswordRule` in app.rs: 12+ characters, mixed case, a number.
#[laravel::input]
#[validate(authenticated)]
pub struct ChangePassword {
    #[validate(required)]
    current_password: Password,
    #[validate(required, password, confirmed, different(current_password))]
    password: Password,
}

/// POST /change-password: signs out every other device, keeps this one.
pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    input: ValidRequest<ChangePassword>,
) -> laravel::Result<Json<Value>> {
    let (form, request) = input.into_parts();

    if !user.has_password(form.current_password.as_str()) {
        invalid!(current_password => "The password is incorrect.");
    }

    update!(user {
        password_hash: hash_password(form.password.as_str())?,
        password_changed_at: laravel::now(),
    })
    .await?;

    if let Some(plain) = request.bearer_token() {
        PersonalAccessToken::revoke_others(&user, plain).await?;
    }

    Ok(Json(json!({ "message": "Password changed." })))
}
