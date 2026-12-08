import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProperty } from '../contexts/PropertyContext';
import { Home } from 'lucide-react';
import PropertyCard from '../components/PropertyCard';

const TYPE_LABELS: Record<string, string> = {
  house: 'Houses',
  apartment: 'Apartments',
  land: 'Land',
  commercial: 'Commercial Properties'
};

const PropertyTypePage: React.FC = () => {
  const { type } = useParams<{ type: string }>();
  const { properties } = useProperty();

  const normalizedType = (type || '').toLowerCase();
  const heading = TYPE_LABELS[normalizedType];

  const filteredProperties = useMemo(
    () => properties.filter((p) => p.type === normalizedType),
    [properties, normalizedType]
  );

  if (!heading) {
    return (
      <div className="min-h-screen bg-light flex items-center justify-center px-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-ink mb-4">Page Not Found</h2>
          <p className="text-gray-600 mb-6">
            The property category you are looking for does not exist.
          </p>
          <Link
            to="/properties"
            className="inline-flex items-center px-4 py-2 bg-navy text-white rounded-md hover:bg-secondary transition-colors"
          >
            <Home className="h-4 w-4 mr-2" />
            Back to All Properties
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <section className="mb-10 flex flex-col justify-between gap-5 rounded-3xl bg-gradient-to-br from-dark-coffee to-light-coffee p-7 text-white shadow-lg sm:flex-row sm:items-end md:p-9">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-white/75">Browse by category</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h1>
            <p className="mt-3 text-white/85">
              {filteredProperties.length} {filteredProperties.length === 1 ? 'property' : 'properties'} to explore
            </p>
          </div>
          <Link
            to="/properties"
            className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-5 py-3 font-semibold text-dark-coffee transition-colors hover:bg-warm-cream sm:self-auto"
          >
            <Home className="h-4 w-4" />
            View all properties
          </Link>
        </section>

        {/* Properties Grid */}
        {filteredProperties.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredProperties.map((property, index) => (
              <PropertyCard key={property.id} property={property} animationIndex={index} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-light-border bg-white px-6 py-14 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-espresso">No {heading.toLowerCase()} available yet</h2>
            <p className="mx-auto mt-2 max-w-lg text-secondary-text">
              Browse all listings to see more homes, land, and commercial spaces.
            </p>
            <Link
              to="/properties"
              className="mt-6 inline-flex items-center rounded-xl bg-primary px-5 py-3 font-semibold text-white transition-colors hover:bg-dark-green"
            >
              Browse all properties
            </Link>
          </div>
          )}
      </div>
    </div>
  );
};

export default PropertyTypePage;
