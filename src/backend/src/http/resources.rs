//! JSON shapes the React app reads (src/frontend/src/types). camelCase keys, quantities as
//! strings so decimals never pass through a float, dates as "m/d/Y h:i:s A" in UTC.

use laravel::db;
use laravel::numeric::Decimal;
use laravel::time::{Dates, Timestamp};
use serde::Serialize;

use crate::models::User;

pub fn display_time(at: &Timestamp) -> String {
    at.format("%m/%d/%Y %I:%M:%S %p").to_string()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserResource {
    id: i32,
    name: String,
    username: String,
    email: Option<String>,
    employee_no: Option<String>,
    created_at: String,
    updated_at: String,
}

impl From<&User> for UserResource {
    fn from(user: &User) -> Self {
        Self {
            id: user.id,
            name: user.display_name(),
            username: user.username.clone(),
            email: user.email.clone(),
            employee_no: user.employee_no.clone(),
            created_at: display_time(&user.created_at),
            updated_at: display_time(&user.updated_at),
        }
    }
}

/// An item joined with its category, base unit and summed stock (see `items::rows`).
#[derive(db::FromRow)]
pub struct ItemRow {
    pub id: u64,
    pub sku: String,
    pub name: String,
    pub description: Option<String>,
    pub item_category_id: Option<u64>,
    pub category_code: Option<String>,
    pub category_name: Option<String>,
    pub base_uom_id: u64,
    pub uom_code: String,
    pub uom_name: String,
    pub uom_precision: u8,
    pub tracking_type: String,
    pub reorder_point: Decimal,
    pub reorder_qty: Decimal,
    pub min_stock: Decimal,
    pub max_stock: Option<Decimal>,
    pub on_hand: Decimal,
    pub standard_cost_centavos: i64,
    pub weight_kg: Option<Decimal>,
    pub volume_m3: Option<Decimal>,
    pub shelf_life_days: Option<u16>,
    pub is_active: bool,
    pub created_by: Option<i32>,
    pub updated_by: Option<i32>,
    pub created_at: Option<Timestamp>,
    pub updated_at: Option<Timestamp>,
    pub deleted_at: Option<Timestamp>,
}

#[derive(Serialize)]
pub struct Ref {
    pub id: u64,
    pub code: String,
    pub name: String,
}

#[derive(Serialize)]
pub struct UomRef {
    pub id: u64,
    pub code: String,
    pub name: String,
    pub precision: u8,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemResource {
    id: u64,
    sku: String,
    name: String,
    description: Option<String>,
    item_category_id: Option<u64>,
    category: Option<Ref>,
    base_uom_id: u64,
    base_uom: UomRef,
    tracking_type: String,
    reorder_point: String,
    reorder_qty: String,
    min_stock: String,
    max_stock: Option<String>,
    on_hand: String,
    standard_cost_centavos: i64,
    standard_cost: f64,
    weight_kg: Option<String>,
    volume_m3: Option<String>,
    shelf_life_days: Option<u16>,
    is_active: bool,
    created_by: Option<i32>,
    updated_by: Option<i32>,
    created_at: Option<String>,
    updated_at: Option<String>,
    deleted_at: Option<String>,
}

impl From<ItemRow> for ItemResource {
    fn from(row: ItemRow) -> Self {
        let category = match (row.item_category_id, row.category_code, row.category_name) {
            (Some(id), Some(code), Some(name)) => Some(Ref { id, code, name }),
            _ => None,
        };

        Self {
            id: row.id,
            sku: row.sku,
            name: row.name,
            description: row.description,
            item_category_id: row.item_category_id,
            category,
            base_uom_id: row.base_uom_id,
            base_uom: UomRef {
                id: row.base_uom_id,
                code: row.uom_code,
                name: row.uom_name,
                precision: row.uom_precision,
            },
            tracking_type: row.tracking_type,
            reorder_point: row.reorder_point.to_string(),
            reorder_qty: row.reorder_qty.to_string(),
            min_stock: row.min_stock.to_string(),
            max_stock: row.max_stock.map(|value| value.to_string()),
            on_hand: row.on_hand.to_string(),
            standard_cost_centavos: row.standard_cost_centavos,
            standard_cost: (row.standard_cost_centavos as f64) / 100.0,
            weight_kg: row.weight_kg.map(|value| value.to_string()),
            volume_m3: row.volume_m3.map(|value| value.to_string()),
            shelf_life_days: row.shelf_life_days,
            is_active: row.is_active,
            created_by: row.created_by,
            updated_by: row.updated_by,
            created_at: row.created_at.as_ref().map(display_time),
            updated_at: row.updated_at.as_ref().map(display_time),
            deleted_at: row.deleted_at.as_ref().map(display_time),
        }
    }
}
