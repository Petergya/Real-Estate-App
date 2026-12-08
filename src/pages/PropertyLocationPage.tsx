import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import PropertyCard from '../components/PropertyCard';
import { useProperty } from '../contexts/PropertyContext';

const formatCityName = (value: string) =>
  value
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const PropertyLocationPage: React.FC = () => {
  const { city = '' } = useParams<{ city: string }>();
  const { properties } = useProperty();
  const normalizedCity = city.trim().toLowerCase();
  const propertiesInCity = useMemo(
    () => properties.filter((property) => property.location.city.toLowerCase() === normalizedCity),
    [properties, normalizedCity]
  );
  const cityName = propertiesInCity[0]?.location.city ?? formatCityName(city);

  return (
    <div className="min-h-screen bg-warm-cream py-8 md:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/properties"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-dark-coffee transition-colors hover:text-light-coffee"
        >
          <ArrowLeft className="h-4 w-4" />
          All properties
        </Link>

        <section className="mb-10 overflow-hidden rounded-3xl bg-gradient-to-br from-dark-coffee to-light-coffee p-7 text-white shadow-lg sm:p-10">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white/90">
                <MapPin className="h-4 w-4" />
                Explore by location
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Properties in {cityName}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
                Browse homes, land, and commercial spaces available in {cityName}.
              </p>
            </div>
            <p className="shrink-0 rounded-2xl bg-white/10 px-5 py-4 text-sm text-white/90">
              <span className="block text-2xl font-bold text-white">{propertiesInCity.length}</span>
              {propertiesInCity.length === 1 ? 'property listed' : 'properties listed'}
            </p>
          </div>
        </section>

        {propertiesInCity.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {propertiesInCity.map((property, index) => (
              <PropertyCard key={property.id} property={property} animationIndex={index} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-light-border bg-white px-6 py-14 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-espresso">No listings found in {cityName} yet</h2>
            <p className="mx-auto mt-2 max-w-lg text-secondary-text">
              Try browsing all available properties or check back later for new listings.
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

export default PropertyLocationPage;
