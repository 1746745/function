export interface BaseItem {
  id: string;
  type: string;
  createdAt: string;
  updatedAt: string;
}

export interface FloorMap extends BaseItem {
  type: 'floormap';
  name: string;
  imageUrl: string;
  width: number;
  height: number;
}

export interface Area extends BaseItem {
  type: 'area';
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  floorMapId: string;
}

export interface Equipment extends BaseItem {
  type: 'equipment';
  name: string;
  equipmentType: string;
  description: string;
  areaId: string;
}