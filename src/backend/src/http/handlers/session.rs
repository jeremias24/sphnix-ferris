use laravel::auth::Authenticated;
use laravel::hash::Password;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::{Value, json};

use crate::http::resources::UserResource;
use crate::models::{PersonalAccessToken, User};

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    /// A username or an email address, like the FastAPI backend accepts.
    #[validate(required, max_length(150))]
    username: String,
    #[validate(required)]
    password: Password,
    #[serde(default)]
    remember: bool,
}

/// POST /login: `{ data: User, token }`. Without "remember me" the token lasts 12 hours.
pub async fn store(Valid(form): Valid<Login>) -> laravel::Result<Json<Value>> {
    let user = User::query()
        .filter(User::username.eq(&form.username) | User::email.eq(&form.username))
        .first()
        .await?;

    // One message for an unknown user and a wrong password, so logins don't reveal who exists...
    let Some(mut user) = user.filter(|user| user.is_active && user.has_password(form.password.as_str())) else {
        invalid!(username => "These credentials do not match our records.");
    };

    update!(user {
        last_login_at: laravel::now()
    })
    .await?;

    let expires_at = (!form.remember).then(|| (laravel::now() + 12.hours()).timestamp());
    let token = PersonalAccessToken::issue(&user, expires_at).await?;

    Ok(Json(json!({ "data": UserResource::from(&user), "token": token })))
}

/// POST /verify-token: who the bearer token belongs to. A 401 means "not signed in".
pub async fn show(Authenticated(user): Authenticated<User>) -> Json<Value> {
    Json(json!({ "data": UserResource::from(&user) }))
}

/// POST /logout: revokes only the token that made this request.
pub async fn destroy(request: Request) -> laravel::Result<Json<Value>> {
    if let Some(plain) = request.bearer_token() {
        PersonalAccessToken::revoke(plain).await?;
    }

    Ok(Json(json!({ "message": "Logged out." })))
}
