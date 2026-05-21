import { handle } from '@/lib/api-helpers';
import { listNodes } from '@/lib/nodes';

export async function GET() {
  return handle(() => {
    return listNodes().map((n) => ({
      kind:        n.meta.kind,
      name:        n.meta.name,
      description: n.meta.description,
      category:    n.meta.category,
      icon:        n.meta.icon,
      defaultConfig: n.meta.defaultConfig,
      schema:      n.schema,
    }));
  });
}
