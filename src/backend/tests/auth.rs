use app::models::{PersonalAccessToken, User, hash_password};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_log_in_by_username_and_get_a_token(app: Application) -> laravel::Result<()> {
    create!(User::factory() { username: "juan", password_hash: hash_password("Secret-pass-123")? }).await?;

    let response = app
        .post("/api/v1/login")
        .json(json!({ "username": "juan", "password": "Secret-pass-123" }))
        .await;

    response.assert_ok().assert_json_path("data.username", "juan");
    let token = response.json()["token"].as_str().unwrap().to_owned();

    app.post("/api/v1/verify-token")
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.username", "juan");

    Ok(())
}

#[laravel::test]
async fn a_wrong_password_is_a_422_on_username(app: Application) -> laravel::Result<()> {
    create!(User::factory() { username: "juan" }).await?;

    app.post("/api/v1/login")
        .json(json!({ "username": "juan", "password": "nope" }))
        .await
        .assert_unprocessable()
        .assert_invalid(&["username"]);

    Ok(())
}

#[laravel::test]
async fn inactive_users_cannot_log_in(app: Application) -> laravel::Result<()> {
    create!(User::factory() { username: "gone", password_hash: hash_password("Secret-pass-123")?, is_active: false })
        .await?;

    app.post("/api/v1/login")
        .json(json!({ "username": "gone", "password": "Secret-pass-123" }))
        .await
        .assert_unprocessable();

    Ok(())
}

#[laravel::test]
async fn protected_routes_need_a_valid_token(app: Application) {
    app.post("/api/v1/verify-token")
        .json(json!({}))
        .await
        .assert_unauthorized();
    app.get("/api/v1/items")
        .token("1|not-a-real-token")
        .json(json!({}))
        .await
        .assert_unauthorized();
}

#[laravel::test]
async fn logging_out_revokes_the_token(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let token = PersonalAccessToken::issue(&user, None).await?;

    app.post("/api/v1/logout").token(&token).await.assert_ok();
    app.post("/api/v1/verify-token")
        .token(&token)
        .json(json!({}))
        .await
        .assert_unauthorized();

    Ok(())
}

#[laravel::test]
async fn changing_the_password_signs_out_other_devices(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password_hash: hash_password("Old-password-123")? }).await?;
    let this_device = PersonalAccessToken::issue(&user, None).await?;
    let other_device = PersonalAccessToken::issue(&user, None).await?;

    app.post("/api/v1/change-password")
        .token(&this_device)
        .json(json!({
            "current_password": "Old-password-123",
            "password": "New-password-456",
            "password_confirmation": "New-password-456",
        }))
        .await
        .assert_ok();

    app.post("/api/v1/verify-token").token(&this_device).await.assert_ok();
    app.post("/api/v1/verify-token")
        .token(&other_device)
        .json(json!({}))
        .await
        .assert_unauthorized();

    Ok(())
}
