use laravel::db::seeder;
use laravel::model::create;
use laravel::str;

use crate::config::services::Admin;
use crate::models::{User, hash_password};

/// Creates the admin login from ADMIN_* in .env. An existing admin is left alone, so
/// re-seeding never resets a password someone has since changed.
#[seeder]
pub async fn admin() -> laravel::Result<()> {
    let admin = laravel::config().section::<Admin>().clone();

    if User::query()
        .filter(User::username.eq(&admin.username))
        .exists()
        .await?
    {
        println!("Admin user \"{}\" already exists - skipped.", admin.username);
        return Ok(());
    }

    let generated = admin.password.is_none();
    let password = admin.password.unwrap_or_else(|| str::random(16));

    create!(User {
        username: &admin.username,
        email: &admin.email,
        password_hash: hash_password(&password)?,
        first_name: &admin.name,
        is_active: true,
    })
    .await?;

    println!("Admin user \"{}\" created.", admin.username);

    if generated {
        println!("Generated password: {password}  (not stored anywhere else - save it now)");
    }

    Ok(())
}
