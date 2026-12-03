use laravel::model::model;
use laravel::time::Timestamp;

/// Unit of measure, such as PCS or KG. `precision` is how many decimals a quantity shows.
#[model]
pub struct Uom {
    pub id: u64,
    pub code: String,
    pub name: String,
    #[default]
    pub precision: u8,
    #[default]
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct ItemCategory {
    pub id: u64,
    pub parent_id: Option<u64>,
    pub code: String,
    pub name: String,
    #[default]
    pub is_active: bool,
    pub created_by: Option<i32>,
    pub updated_by: Option<i32>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
