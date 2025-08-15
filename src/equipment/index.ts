import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getContainer } from '../shared/cosmosClient';
import { Equipment } from '../shared/types';
import { v4 as uuidv4 } from 'uuid';

export async function equipmentHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  context.log(`Http function processed request for url "${request.url}"`);

  try {
    const container = await getContainer();
    const method = request.method.toLowerCase();
    const id = request.params.id;

    switch (method) {
      case 'get':
        if (id) {
          // Get specific equipment
          const { resource: equipment } = await container.item(id, 'equipment').read<Equipment>();
          if (!equipment) {
            return { status: 404, jsonBody: { error: 'Equipment not found' } };
          }
          return { status: 200, jsonBody: equipment };
        } else {
          // Get equipment by area ID
          const areaId = request.query.get('areaId');
          if (areaId) {
            const { resources: equipment } = await container.items
              .query<Equipment>({
                query: 'SELECT * FROM c WHERE c.type = "equipment" AND c.areaId = @areaId',
                parameters: [{ name: '@areaId', value: areaId }]
              })
              .fetchAll();
            return { status: 200, jsonBody: equipment };
          } else {
            // Get all equipment
            const { resources: equipment } = await container.items
              .query<Equipment>('SELECT * FROM c WHERE c.type = "equipment"')
              .fetchAll();
            return { status: 200, jsonBody: equipment };
          }
        }

      case 'post':
        // Create new equipment
        const newEquipmentData = await request.json() as Partial<Equipment>;
        const newEquipment: Equipment = {
          id: uuidv4(),
          type: 'equipment',
          name: newEquipmentData.name || '',
          equipmentType: newEquipmentData.equipmentType || '',
          description: newEquipmentData.description || '',
          areaId: newEquipmentData.areaId || '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const { resource: createdEquipment } = await container.items.create(newEquipment);
        return { status: 201, jsonBody: createdEquipment };

      case 'put':
        if (!id) {
          return { status: 400, jsonBody: { error: 'ID is required for update' } };
        }
        // Update equipment
        const updateData = await request.json() as Partial<Equipment>;
        const { resource: existingEquipment } = await container.item(id, 'equipment').read<Equipment>();
        if (!existingEquipment) {
          return { status: 404, jsonBody: { error: 'Equipment not found' } };
        }
        const updatedEquipment: Equipment = {
          ...existingEquipment,
          ...updateData,
          updatedAt: new Date().toISOString(),
        };
        const { resource: savedEquipment } = await container.item(id, 'equipment').replace(updatedEquipment);
        return { status: 200, jsonBody: savedEquipment };

      case 'delete':
        if (!id) {
          return { status: 400, jsonBody: { error: 'ID is required for delete' } };
        }
        // Delete equipment
        await container.item(id, 'equipment').delete();
        return { status: 204 };

      default:
        return { status: 405, jsonBody: { error: 'Method not allowed' } };
    }
  } catch (error) {
    context.log('Error in equipmentHandler:', error);
    return {
      status: 500,
      jsonBody: { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' }
    };
  }
}

app.http('equipment', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',
  handler: equipmentHandler,
  route: 'equipment'
});

app.http('equipmentById', {
  methods: ['GET', 'PUT', 'DELETE'],
  authLevel: 'anonymous',
  handler: equipmentHandler,
  route: 'equipment/{id}'
});