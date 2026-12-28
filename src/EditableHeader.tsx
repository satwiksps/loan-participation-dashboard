import type { IHeaderParams } from 'ag-grid-community';
import { Pencil } from 'lucide-react';

export function EditableHeader({ displayName }: IHeaderParams) {
  return (
    <span className="editable-title">
      <Pencil aria-hidden="true" size={13} />
      {displayName}
    </span>
  );
}
