/**
 * Create (/items/new) and edit (/items/:id/edit) an item on its own page.
 *
 * Used when ItemsPage has formMode="page" (see components/form-shell/form-mode.ts).
 * The form itself is ItemForm; this only adds the title, the card and where
 * to go afterwards.
 */
import { useNavigate, useParams } from 'react-router'
import { Card, CardContent } from '@/components/card/Card'
import { ItemForm } from '@/features/items/ItemForm'

export function ItemFormPage() {
  const { id } = useParams()
  const itemId = id ? Number(id) : null
  const navigate = useNavigate()
  const backToList = () => navigate('/items')

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">{itemId ? 'Edit item' : 'New item'}</h1>

      <Card>
        <CardContent>
          {/* key: going from one item's edit page to another's must start a
              fresh form, not keep the previous item's typed values. */}
          <ItemForm
            key={itemId ?? 'new'}
            itemId={itemId}
            onSaved={backToList}
            onCancel={backToList}
          />
        </CardContent>
      </Card>
    </div>
  )
}
