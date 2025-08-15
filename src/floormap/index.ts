import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getContainer } from '../shared/cosmosClient';
import { FloorMap } from '../shared/types';
import { v4 as uuidv4 } from 'uuid';

export async function floorMapHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  context.log(`Http function processed request for url "${request.url}"`);

  try {
    const container = await getContainer();
    const method = request.method.toLowerCase();
    const id = request.params.id;

    switch (method) {
      case 'get':
        if (id) {
          // Get specific floor map
          const { resource: floorMap } = await container.item(id, 'floormap').read<FloorMap>();
          if (!floorMap) {
            return { status: 404, jsonBody: { error: 'Floor map not found' } };
          }
          return { status: 200, jsonBody: floorMap };
        } else {
          // Get all floor maps
          const { resources: floorMaps } = await container.items
            .query<FloorMap>('SELECT * FROM c WHERE c.type = "floormap"')
            .fetchAll();
          return { status: 200, jsonBody: floorMaps };
        }

      case 'post':
        // Create new floor map
        const newFloorMapData = await request.json() as Partial<FloorMap>;
        const newFloorMap: FloorMap = {
          id: uuidv4(),
          type: 'floormap',
          name: newFloorMapData.name || '',
          imageUrl: newFloorMapData.imageUrl || '',
          width: newFloorMapData.width || 0,
          height: newFloorMapData.height || 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const { resource: createdFloorMap } = await container.items.create(newFloorMap);
        return { status: 201, jsonBody: createdFloorMap };

      case 'put':
        if (!id) {
          return { status: 400, jsonBody: { error: 'ID is required for update' } };
        }
        // Update floor map
        const updateData = await request.json() as Partial<FloorMap>;
        const { resource: existingFloorMap } = await container.item(id, 'floormap').read<FloorMap>();
        if (!existingFloorMap) {
          return { status: 404, jsonBody: { error: 'Floor map not found' } };
        }
        const updatedFloorMap: FloorMap = {
          ...existingFloorMap,
          ...updateData,
          updatedAt: new Date().toISOString(),
        };
        const { resource: savedFloorMap } = await container.item(id, 'floormap').replace(updatedFloorMap);
        return { status: 200, jsonBody: savedFloorMap };

      case 'delete':
        if (!id) {
          return { status: 400, jsonBody: { error: 'ID is required for delete' } };
        }
        // Delete floor map
        await container.item(id, 'floormap').delete();
        return { status: 204 };

      default:
        return { status: 405, jsonBody: { error: 'Method not allowed' } };
    }
  } catch (error) {
    context.log('Error in floorMapHandler:', error);
    return {
      status: 500,
      jsonBody: { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' }
    };
  }
}

app.http('floormap', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',
  handler: floorMapHandler,
  route: 'floormap'
});

app.http('floormapById', {
  methods: ['GET', 'PUT', 'DELETE'],
  authLevel: 'anonymous',
  handler: floorMapHandler,
  route: 'floormap/{id}'
});