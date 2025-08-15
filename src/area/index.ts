import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getContainer } from '../shared/cosmosClient';
import { Area } from '../shared/types';
import { v4 as uuidv4 } from 'uuid';

export async function areaHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  context.log(`Http function processed request for url "${request.url}"`);

  try {
    const container = await getContainer();
    const method = request.method.toLowerCase();
    const id = request.params.id;

    switch (method) {
      case 'get':
        if (id) {
          // Get specific area
          const { resource: area } = await container.item(id, 'area').read<Area>();
          if (!area) {
            return { status: 404, jsonBody: { error: 'Area not found' } };
          }
          return { status: 200, jsonBody: area };
        } else {
          // Get areas by floor map ID
          const floorMapId = request.query.get('floorMapId');
          if (floorMapId) {
            const { resources: areas } = await container.items
              .query<Area>({
                query: 'SELECT * FROM c WHERE c.type = "area" AND c.floorMapId = @floorMapId',
                parameters: [{ name: '@floorMapId', value: floorMapId }]
              })
              .fetchAll();
            return { status: 200, jsonBody: areas };
          } else {
            // Get all areas
            const { resources: areas } = await container.items
              .query<Area>('SELECT * FROM c WHERE c.type = "area"')
              .fetchAll();
            return { status: 200, jsonBody: areas };
          }
        }

      case 'post':
        // Create new area
        const newAreaData = await request.json() as Partial<Area>;
        const newArea: Area = {
          id: uuidv4(),
          type: 'area',
          name: newAreaData.name || '',
          x: newAreaData.x || 0,
          y: newAreaData.y || 0,
          width: newAreaData.width || 0,
          height: newAreaData.height || 0,
          floorMapId: newAreaData.floorMapId || '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const { resource: createdArea } = await container.items.create(newArea);
        return { status: 201, jsonBody: createdArea };

      case 'put':
        if (!id) {
          return { status: 400, jsonBody: { error: 'ID is required for update' } };
        }
        // Update area
        const updateData = await request.json() as Partial<Area>;
        const { resource: existingArea } = await container.item(id, 'area').read<Area>();
        if (!existingArea) {
          return { status: 404, jsonBody: { error: 'Area not found' } };
        }
        const updatedArea: Area = {
          ...existingArea,
          ...updateData,
          updatedAt: new Date().toISOString(),
        };
        const { resource: savedArea } = await container.item(id, 'area').replace(updatedArea);
        return { status: 200, jsonBody: savedArea };

      case 'delete':
        if (!id) {
          return { status: 400, jsonBody: { error: 'ID is required for delete' } };
        }
        // Delete area and all associated equipment
        await container.item(id, 'area').delete();
        
        // Also delete associated equipment
        const { resources: equipment } = await container.items
          .query({
            query: 'SELECT * FROM c WHERE c.type = "equipment" AND c.areaId = @areaId',
            parameters: [{ name: '@areaId', value: id }]
          })
          .fetchAll();
        
        for (const eq of equipment) {
          await container.item(eq.id, 'equipment').delete();
        }
        
        return { status: 204 };

      default:
        return { status: 405, jsonBody: { error: 'Method not allowed' } };
    }
  } catch (error) {
    context.log('Error in areaHandler:', error);
    return {
      status: 500,
      jsonBody: { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' }
    };
  }
}

app.http('area', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',
  handler: areaHandler,
  route: 'area'
});

app.http('areaById', {
  methods: ['GET', 'PUT', 'DELETE'],
  authLevel: 'anonymous',
  handler: areaHandler,
  route: 'area/{id}'
});