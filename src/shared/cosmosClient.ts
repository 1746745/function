import { CosmosClient, Database, Container } from '@azure/cosmos';

const connectionString = process.env.COSMOS_DB_CONNECTION_STRING || '';
const databaseId = process.env.COSMOS_DB_DATABASE_ID || 'FloorMapDB';
const containerId = process.env.COSMOS_DB_CONTAINER_ID || 'Items';

let client: CosmosClient;
let database: Database;
let container: Container;

export async function initializeCosmosClient(): Promise<Container> {
  if (!container) {
    client = new CosmosClient(connectionString);
    
    // Create database if it doesn't exist
    const { database: db } = await client.databases.createIfNotExists({
      id: databaseId
    });
    database = db;
    
    // Create container if it doesn't exist
    const { container: cont } = await database.containers.createIfNotExists({
      id: containerId,
      partitionKey: { paths: ['/type'] }
    });
    container = cont;
  }
  
  return container;
}

export async function getContainer(): Promise<Container> {
  if (!container) {
    return await initializeCosmosClient();
  }
  return container;
}