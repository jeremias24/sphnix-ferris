use laravel::db::{self, col};
use laravel::model::model;
use laravel::numeric::Decimal;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

/// How stock of an item is counted: plain quantity, by lot, or one serial per unit.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum TrackingType {
    #[serde(rename = "none")]
    Untracked,
    Lot,
    Serial,
}

impl TrackingType {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Untracked => "none",
            Self::Lot => "lot",
            Self::Serial => "serial",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::Untracked => "None",
            Self::Lot => "Lot tracked",
            Self::Serial => "Serialized",
        }
    }
}

/// `deleted_at` is a soft delete: queries leave those rows out unless asked (see `Trashed`).
#[model]
pub struct Item {
    pub id: u64,
    pub sku: String,
    pub name: String,
    pub description: Option<String>,
    pub item_category_id: Option<u64>,
    pub base_uom_id: u64,
    #[default]
    pub tracking_type: TrackingType,
    #[default]
    pub reorder_point: Decimal,
    #[default]
    pub reorder_qty: Decimal,
    #[default]
    pub min_stock: Decimal,
    pub max_stock: Option<Decimal>,
    #[default]
    pub standard_cost_centavos: i64,
    pub weight_kg: Option<Decimal>,
    pub volume_m3: Option<Decimal>,
    pub shelf_life_days: Option<u16>,
    #[default]
    pub is_active: bool,
    pub created_by: Option<i32>,
    pub updated_by: Option<i32>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
    pub deleted_at: Option<Timestamp>,
}

impl Item {
    pub async fn find_live(id: u64) -> laravel::Result<Self> {
        Self::query()
            .filter(Self::id.eq(id) & Self::deleted_at.is_null())
            .first_or_fail()
            .await
    }

    pub async fn has_stock_on_hand(&self) -> laravel::Result<bool> {
        db::table("stocks")
            .filter(col("item_id").eq(self.id) & col("qty_on_hand").gt(0))
            .exists()
            .await
    }
}

/// One row of `activity_logs`, which feeds the dashboard's "recent activity".
pub async fn log_activity(user_id: i32, subject: &str, subject_id: u64, action: &str) -> laravel::Result<()> {
    db::table("activity_logs")
        .insert(db::values! {
            user_id: user_id,
            subject_type: subject,
            subject_id: subject_id,
            action: action,
            created_at: laravel::now(),
        })
        .await?;

    Ok(())
}
