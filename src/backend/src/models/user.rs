use argon2::Argon2;
use argon2::password_hash::{PasswordHash as Argon2Hash, PasswordHasher, PasswordVerifier, SaltString};
use laravel::auth::Authenticatable;
use laravel::hash::PasswordHash;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::str;
use laravel::time::Timestamp;

/// A person who can sign in. This is the same `users` table the FastAPI backend
/// (sphnix-app) uses, so both backends share accounts: passwords are argon2id in
/// `password_hash`, exactly as FastAPI's `pwdlib` writes them.
#[model]
pub struct User {
    pub id: i32,
    pub username: String,
    pub email: Option<String>,
    #[serde(skip)]
    pub password_hash: String,
    pub password_changed_at: Option<Timestamp>,
    pub employee_no: Option<String>,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub section: Option<String>,
    pub department: Option<String>,
    pub division: Option<String>,
    pub position: Option<String>,
    pub is_active: bool,
    pub last_login_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl User {
    /// "First Last", or the username when the name is empty.
    pub fn display_name(&self) -> String {
        let name = [self.first_name.as_deref(), self.last_name.as_deref()]
            .into_iter()
            .flatten()
            .collect::<Vec<_>>()
            .join(" ");

        if name.trim().is_empty() {
            self.username.clone()
        } else {
            name
        }
    }

    pub fn has_password(&self, plain: &str) -> bool {
        Argon2Hash::new(&self.password_hash)
            .is_ok_and(|hash| Argon2::default().verify_password(plain.as_bytes(), &hash).is_ok())
    }
}

/// An argon2id hash that both this API and FastAPI's `pwdlib` can verify.
pub fn hash_password(plain: &str) -> laravel::Result<String> {
    // 16 random bytes from the OS's secure generator, as argon2 recommends...
    let salt = SaltString::encode_b64(str::random(16).as_bytes())
        .map_err(|error| laravel::Error::msg(format!("couldn't make a salt: {error}")))?;

    Argon2::default()
        .hash_password(plain.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|error| laravel::Error::msg(format!("couldn't hash the password: {error}")))
}

// Bearer tokens only: no session login and no remember-me cookie, so the framework
// never needs the password hash (Laravel for Rust's own hasher is bcrypt-only).
impl Authenticatable for User {
    type Id = i32;

    const LOGIN_FIELD: &'static str = "username";

    fn auth_id(&self) -> i32 {
        self.id
    }

    fn auth_password(&self) -> Option<&PasswordHash> {
        None
    }

    fn remember_token(&self) -> Option<&str> {
        None
    }
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            username: fake.unique().user_name(),
            email: fake.unique().email(),
            password_hash: hash_password("password").unwrap_or_default(),
            first_name: fake.name(),
            is_active: true,
        })
    }
}
