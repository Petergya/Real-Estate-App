import React, { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useProperty } from '../contexts/PropertyContext';
import type { PropertyFilters } from '../contexts/PropertyContext';
import { Map, ChevronLeft, ChevronRight } from 'lucide-react';
import SearchFilters from '../components/SearchFilters';
import PropertyCard from '../components/PropertyCard';

const Properties: React.FC = () => {
  const { properties, isLoading, loadError } = useProperty();
  const [searchParams] = useSearchParams();
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 9;

  const [filters, setFilters] = useState<PropertyFilters>(() => {
    const amenitiesParam = searchParams.get('amenities');
    return {
      search: searchParams.get('search') || '',
      location: searchParams.get('location') || '',
      type: searchParams.get('type') || '',
      status: searchParams.get('status') || '',
      minPrice: searchParams.get('minPrice') || '',
      maxPrice: searchParams.get('maxPrice') || '',
      bedrooms: searchParams.get('bedrooms') || '',
      bathrooms: searchParams.get('bathrooms') || '',
      minArea: searchParams.get('minArea') || '',
      maxArea: searchParams.get('maxArea') || '',
      furnished: searchParams.get('furnished') || '',
      petFriendly: searchParams.get('petFriendly') || '',
      parking: searchParams.get('parking') || '',
      amenities: amenitiesParam ? amenitiesParam.split(',').filter(Boolean) : [],
    };
  });

  const filteredProperties = useMemo(() => {
    return properties.filter(property => {
      // Text search across title and city
      if (
        filters.search &&
        !property.title.toLowerCase().includes(filters.search.toLowerCase()) &&
        !property.location.city.toLowerCase().includes(filters.search.toLowerCase())
      ) {
        return false;
      }

      // Basic category filters
      if (filters.type && property.type !== filters.type) return false;
      if (filters.status && property.status !== filters.status) return false;

      // Price range
      if (filters.minPrice && property.price.usd < parseInt(filters.minPrice, 10)) return false;
      if (filters.maxPrice && property.price.usd > parseInt(filters.maxPrice, 10)) return false;

      // Bedrooms / bathrooms
      if (filters.bedrooms && property.features.bedrooms !== parseInt(filters.bedrooms, 10)) return false;
      if (filters.bathrooms && property.features.bathrooms !== parseInt(filters.bathrooms, 10)) return false;

      // Area range
      if (filters.minArea && property.features.area < parseInt(filters.minArea, 10)) return false;
      if (filters.maxArea && property.features.area > parseInt(filters.maxArea, 10)) return false;

      // Location text (city/state)
      if (
        filters.location &&
        !`${property.location.city} ${property.location.state}`
          .toLowerCase()
          .includes(filters.location.toLowerCase())
      ) {
        return false;
      }

      // Furnished / pet friendly / parking
      if (filters.furnished && property.features.furnished !== (filters.furnished === 'true')) return false;
      if (filters.petFriendly && property.features.petFriendly !== (filters.petFriendly === 'true')) return false;
      if (filters.parking && property.features.parking !== (filters.parking === 'true')) return false;

      // Amenities (must include all selected)
      if (filters.amenities && filters.amenities.length > 0) {
        const hasAllAmenities = filters.amenities.every(amenity =>
          property.amenities.includes(amenity)
        );
        if (!hasAllAmenities) return false;
      }

      return true;
    });
  }, [properties, filters]);

  const handleSearch = (newFilters: PropertyFilters) => {
    setFilters(newFilters);
    setCurrentPage(1);
  };

  const totalPages = Math.ceil(filteredProperties.length / itemsPerPage);
  const paginatedProperties = filteredProperties.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );


  return (
    <div className="min-h-screen bg-light py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <section className="mb-8 flex flex-col justify-between gap-6 rounded-3xl bg-gradient-to-br from-dark-coffee to-light-coffee p-7 text-white shadow-lg sm:flex-row sm:items-end md:p-9">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-white/75">Habixa property collection</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Find a place to call home</h1>
            <p className="mt-3 text-white/85">
              Showing {filteredProperties.length} of {properties.length} properties
            </p>
          </div>
          <Link
            to="/properties/map"
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-white px-5 py-3 font-semibold text-dark-coffee transition-colors hover:bg-warm-cream sm:self-auto"
          >
            <Map className="h-4 w-4" />
            Explore map
          </Link>
        </section>

        {/* Quick category links */}
        <div className="mb-6">
          <div className="flex flex-wrap gap-3">
            <Link
              to="/properties/type/house"
              className="inline-flex items-center rounded-full border border-dark-coffee/20 bg-white px-4 py-2 text-sm font-medium text-dark-coffee transition-all hover:border-light-coffee hover:bg-light-coffee/10"
            >
              Houses
            </Link>
            <Link
              to="/properties/type/apartment"
              className="inline-flex items-center rounded-full border border-dark-coffee/20 bg-white px-4 py-2 text-sm font-medium text-dark-coffee transition-all hover:border-light-coffee hover:bg-light-coffee/10"
            >
              Apartments
            </Link>
            <Link
              to="/properties/type/land"
              className="inline-flex items-center rounded-full border border-dark-coffee/20 bg-white px-4 py-2 text-sm font-medium text-dark-coffee transition-all hover:border-light-coffee hover:bg-light-coffee/10"
            >
              Land
            </Link>
            <Link
              to="/properties/type/commercial"
              className="inline-flex items-center rounded-full border border-dark-coffee/20 bg-white px-4 py-2 text-sm font-medium text-dark-coffee transition-all hover:border-light-coffee hover:bg-light-coffee/10"
            >
              Commercial
            </Link>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="mb-8">
          <SearchFilters onSearch={handleSearch} initialFilters={filters} />
        </div>

        {loadError && (
          <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {loadError}
          </div>
        )}

        {isLoading ? (
          <div className="rounded-xl bg-white py-16 text-center text-gray-600" role="status">
            Loading properties...
          </div>
        ) : (
          <>
            {/* Properties Grid */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {paginatedProperties.map((property, index) => (
                <PropertyCard key={property.id} property={property} animationIndex={index} />
              ))}
            </div>

            {/* Pagination Setup */}
            {totalPages > 1 && (
              <div className="mt-12 flex justify-center items-center space-x-4">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className={`p-2 rounded-md ${currentPage === 1 ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-200'} transition-colors`}
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <span className="text-gray-700 font-medium">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className={`p-2 rounded-md ${currentPage === totalPages ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-200'} transition-colors`}
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </div>
            )}

            {filteredProperties.length === 0 && (
              <div className="text-center py-12">
                <div className="text-gray-500 text-lg mb-4">No properties found matching your criteria</div>
                <button 
                  onClick={() => handleSearch({})}
                  className="text-primary hover:text-accent font-medium"
                >
                  Clear filters to see all properties
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Properties;