import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { requireSupabase, supabase } from '../lib/supabase';

export interface Property {
  id: string;
  title: string;
  description: string;
  price: {
    usd: number;
    ngn: number;
  };
  type: 'house' | 'apartment' | 'land' | 'commercial';
  status: 'for-sale' | 'for-rent';
  location: {
    address: string;
    city: string;
    state: string;
    coordinates: {
      lat: number;
      lng: number;
    };
  };
  features: {
    bedrooms?: number;
    bathrooms?: number;
    area: number;
    furnished: boolean;
    petFriendly: boolean;
    parking: boolean;
  };
  amenities: string[];
  images: string[];
  videos?: string[];
  availabilityStatus: 'available' | 'sold' | 'taken';
  paymentAmountNgn?: number;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  owner: {
    id: string;
    name: string;
  };
  agent?: {
    id: string;
    name: string;
    commission: number;
  };
  createdAt: string;
  updatedAt: string;
  // Optional land-specific fields
  plotType?: 'residential' | 'commercial' | 'agricultural' | 'mixed';
  topography?: 'flat' | 'sloping' | 'hilly';
  hasSurveyPlan?: boolean;
  hasCOO?: boolean;
  accessRoad?: boolean;
}

export interface PropertyFilters {
  search?: string;
  location?: string;
  city?: string;
  type?: string;
  status?: string;
  minPrice?: string;
  maxPrice?: string;
  bedrooms?: string;
  bathrooms?: string;
  minArea?: string;
  maxArea?: string;
  furnished?: string;
  petFriendly?: string;
  parking?: string;
  amenities?: string[];
}

interface PropertyContextType {
  properties: Property[];
  searchProperties: (filters: PropertyFilters) => Property[];
  getProperty: (id: string) => Property | undefined;
  addProperty: (property: Omit<Property, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateProperty: (id: string, updates: Partial<Property>) => Promise<void>;
  deleteProperty: (id: string) => Promise<void>;
  isLoading: boolean;
  loadError: string | null;
}

const PropertyContext = createContext<PropertyContextType | undefined>(undefined);

export const useProperty = () => {
  const context = useContext(PropertyContext);
  if (!context) {
    throw new Error('useProperty must be used within a PropertyProvider');
  }
  return context;
};

interface SupabasePropertyRow {
  id: string;
  title: string;
  description: string;
  price: Property['price'];
  property_type: Property['type'];
  listing_status: Property['status'];
  location: Property['location'];
  features: Property['features'];
  amenities: string[];
  images: string[];
  videos: string[];
  availability_status: Property['availabilityStatus'];
  payment_amount_ngn: number | null;
  approval_status: NonNullable<Property['approvalStatus']>;
  owner: {
    id: string;
    name: string;
  };
  agent: {
    id: string;
    name: string;
    commission: number;
  } | null;
  metadata: Pick<Property, 'plotType' | 'topography' | 'hasSurveyPlan' | 'hasCOO' | 'accessRoad'>;
  created_at: string;
  updated_at: string;
}

function mapSupabaseProperty(row: SupabasePropertyRow): Property {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    price: row.price,
    type: row.property_type,
    status: row.listing_status,
    location: row.location,
    features: row.features,
    amenities: row.amenities || [],
    images: row.images || [],
    videos: row.videos || [],
    availabilityStatus: row.availability_status,
    paymentAmountNgn: row.payment_amount_ngn ?? undefined,
    approvalStatus: row.approval_status,
    owner: {
      id: row.owner.id,
      name: row.owner.name,
    },
    agent: row.agent
      ? {
          id: row.agent.id,
          name: row.agent.name,
          commission: row.agent.commission,
        }
      : undefined,
    ...(row.metadata || {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getProperties(): Promise<Property[]> {
  const { data, error } = await requireSupabase()
    .from('properties')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Could not load property listings: ${error.message}`);
  return (data || []).map((row) => mapSupabaseProperty(row as SupabasePropertyRow));
}

export const PropertyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthLoading) {
      setIsLoading(true);
      return undefined;
    }

    if (!supabase) {
      setProperties([]);
      setLoadError('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.');
      setIsLoading(false);
      return undefined;
    }
    let active = true;
    setProperties([]);

    const loadProperties = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const loadedProperties = await getProperties();
        if (active) setProperties(loadedProperties);
      } catch (error) {
        console.error('Could not load property listings', error);
        if (active) {
          setProperties([]);
          setLoadError(error instanceof Error ? error.message : 'Could not load property listings.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadProperties();
    const channel = supabase
      .channel('public-properties')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'properties' }, () => {
        void loadProperties();
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') console.error('Property listing updates could not be subscribed to.');
      });

    return () => {
      active = false;
      void supabase?.removeChannel(channel);
    };
  }, [user?.id, isAuthLoading]);

  const searchProperties = (filters: PropertyFilters) => {
    const minPrice = filters.minPrice ? Number(filters.minPrice) : undefined;
    const maxPrice = filters.maxPrice ? Number(filters.maxPrice) : undefined;
    const bedrooms = filters.bedrooms ? Number.parseInt(filters.bedrooms, 10) : undefined;

    return properties.filter(property => {
      const search = filters.search?.toLowerCase().trim();
      const location = filters.location?.toLowerCase().trim();
      if (filters.type && property.type !== filters.type) return false;
      if (filters.status && property.status !== filters.status) return false;
      if (Number.isFinite(minPrice) && property.price.usd < (minPrice as number)) return false;
      if (Number.isFinite(maxPrice) && property.price.usd > (maxPrice as number)) return false;
      if (Number.isFinite(bedrooms) && property.features.bedrooms !== bedrooms) return false;
      if (filters.city && !property.location.city.toLowerCase().includes(filters.city.toLowerCase())) return false;
      if (search && !`${property.title} ${property.description} ${property.location.city} ${property.location.state}`.toLowerCase().includes(search)) return false;
      if (location && !`${property.location.address} ${property.location.city} ${property.location.state}`.toLowerCase().includes(location)) return false;
      if (filters.bathrooms && property.features.bathrooms !== Number(filters.bathrooms)) return false;
      if (filters.furnished === 'true' && !property.features.furnished) return false;
      if (filters.furnished === 'false' && property.features.furnished) return false;
      if (filters.petFriendly === 'true' && !property.features.petFriendly) return false;
      if (filters.parking === 'true' && !property.features.parking) return false;
      if (filters.amenities?.some((amenity) => !property.amenities.includes(amenity))) return false;
      return true;
    });
  };

  const getProperty = (id: string) => {
    return properties.find(property => property.id === id);
  };

  const addProperty = async (propertyData: Omit<Property, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!user) throw new Error('Sign in before creating a property listing.');
    const metadata = {
      plotType: propertyData.plotType,
      topography: propertyData.topography,
      hasSurveyPlan: propertyData.hasSurveyPlan,
      hasCOO: propertyData.hasCOO,
      accessRoad: propertyData.accessRoad,
    };
    const { data, error } = await requireSupabase()
      .from('properties')
      .insert({
        created_by: user.id,
        title: propertyData.title,
        description: propertyData.description,
        price: propertyData.price,
        property_type: propertyData.type,
        listing_status: propertyData.status,
        location: propertyData.location,
        features: propertyData.features,
        amenities: propertyData.amenities,
        images: propertyData.images,
        videos: propertyData.videos || [],
        availability_status: propertyData.availabilityStatus,
        payment_amount_ngn: propertyData.paymentAmountNgn ?? null,
        approval_status: 'pending',
        owner: propertyData.owner,
        agent: propertyData.agent || null,
        metadata,
      })
      .select('*')
      .single();
    if (error) throw new Error(`Could not save the property: ${error.message}`);
    setProperties((previous) => [mapSupabaseProperty(data as SupabasePropertyRow), ...previous.filter((property) => property.id !== data.id)]);
  };

  const updateProperty = async (id: string, updates: Partial<Property>) => {
    const patch: Record<string, unknown> = {};
    if (updates.title !== undefined) patch.title = updates.title;
    if (updates.description !== undefined) patch.description = updates.description;
    if (updates.price !== undefined) patch.price = updates.price;
    if (updates.type !== undefined) patch.property_type = updates.type;
    if (updates.status !== undefined) patch.listing_status = updates.status;
    if (updates.location !== undefined) patch.location = updates.location;
    if (updates.features !== undefined) patch.features = updates.features;
    if (updates.amenities !== undefined) patch.amenities = updates.amenities;
    if (updates.images !== undefined) patch.images = updates.images;
    if (updates.videos !== undefined) patch.videos = updates.videos;
    if (updates.availabilityStatus !== undefined) patch.availability_status = updates.availabilityStatus;
    if ('paymentAmountNgn' in updates) patch.payment_amount_ngn = updates.paymentAmountNgn ?? null;
    if (updates.approvalStatus !== undefined) patch.approval_status = updates.approvalStatus;
    if (updates.owner !== undefined) patch.owner = updates.owner;
    if (updates.agent !== undefined) patch.agent = updates.agent || null;
    if (
      updates.plotType !== undefined
      || updates.topography !== undefined
      || updates.hasSurveyPlan !== undefined
      || updates.hasCOO !== undefined
      || updates.accessRoad !== undefined
    ) {
      const currentMetadata = properties.find((property) => property.id === id);
      patch.metadata = {
        plotType: updates.plotType ?? currentMetadata?.plotType,
        topography: updates.topography ?? currentMetadata?.topography,
        hasSurveyPlan: updates.hasSurveyPlan ?? currentMetadata?.hasSurveyPlan,
        hasCOO: updates.hasCOO ?? currentMetadata?.hasCOO,
        accessRoad: updates.accessRoad ?? currentMetadata?.accessRoad,
      };
    }
    const { data, error } = await requireSupabase()
      .from('properties')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(`Could not update the property: ${error.message}`);
    const saved = mapSupabaseProperty(data as SupabasePropertyRow);
    setProperties((previous) => previous.map((property) => property.id === id ? saved : property));
  };

  const deleteProperty = async (id: string) => {
    const { error } = await requireSupabase().from('properties').delete().eq('id', id);
    if (error) throw new Error(`Could not delete the property: ${error.message}`);
    setProperties((previous) => previous.filter((property) => property.id !== id));
  };

  return (
    <PropertyContext.Provider value={{
      properties,
      searchProperties,
      getProperty,
      addProperty,
      updateProperty,
      deleteProperty,
      isLoading,
      loadError
    }}>
      {children}
    </PropertyContext.Provider>
  );
};