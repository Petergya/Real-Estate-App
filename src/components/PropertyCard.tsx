import React from 'react';
import { Link } from 'react-router-dom';
import { Bath, Bed, MapPin, Square } from 'lucide-react';
import type { Property } from '../contexts/PropertyContext';

interface PropertyCardProps {
  property: Property;
  animationIndex?: number;
}

const PropertyCard: React.FC<PropertyCardProps> = ({ property, animationIndex = 0 }) => {
  const availabilityLabel = property.availabilityStatus === 'available'
    ? 'Available'
    : property.availabilityStatus === 'sold'
      ? 'Sold'
      : 'Taken';
  const animationDelay = `${Math.min(animationIndex, 6) * 65}ms`;

  return (
    <article
      className="property-card property-card-enter group flex h-full flex-col overflow-hidden rounded-2xl border border-light-border bg-white shadow-sm"
      style={{ animationDelay }}
    >
      <div className="relative overflow-hidden">
        <Link to={`/property/${property.id}`} className="block aspect-[16/10] overflow-hidden">
          <img
            src={property.images[0]}
            alt={property.title}
            className="property-card-image h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-dark-coffee shadow-sm">
            {property.status === 'for-sale' ? 'For Sale' : 'For Rent'}
          </span>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold text-white shadow-sm ${
            property.availabilityStatus === 'available'
              ? 'bg-success-green'
              : property.availabilityStatus === 'sold'
                ? 'bg-error-red'
                : 'bg-secondary-text'
          }`}>
            {availabilityLabel}
          </span>
        </div>
        <span className="absolute bottom-4 right-4 rounded-lg bg-dark-coffee/85 px-3 py-1 text-xs font-medium capitalize text-white backdrop-blur-sm">
          {property.type}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-center gap-1.5 text-sm text-secondary-text">
          <MapPin className="h-4 w-4 flex-shrink-0 text-light-coffee" />
          <span>{property.location.city}, {property.location.state}</span>
        </div>
        <h3 className="mb-2 line-clamp-2 text-lg font-bold leading-snug text-espresso">
          {property.title}
        </h3>
        <p className="mb-4 line-clamp-2 text-sm leading-relaxed text-secondary-text">
          {property.description}
        </p>

        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xl font-bold text-dark-coffee">
              ${property.price.usd.toLocaleString()}
            </p>
            <p className="text-xs text-secondary-text">₦{property.price.ngn.toLocaleString()}</p>
          </div>
          {property.features.area > 0 && (
            <span className="flex items-center gap-1 text-sm text-secondary-text">
              <Square className="h-4 w-4 text-light-coffee" />
              {property.features.area} sqm
            </span>
          )}
        </div>

        {(property.features.bedrooms || property.features.bathrooms) && (
          <div className="mb-5 flex items-center gap-4 border-t border-light-border pt-4 text-sm text-secondary-text">
            {property.features.bedrooms && (
              <span className="flex items-center gap-1.5">
                <Bed className="h-4 w-4 text-light-coffee" />
                {property.features.bedrooms} beds
              </span>
            )}
            {property.features.bathrooms && (
              <span className="flex items-center gap-1.5">
                <Bath className="h-4 w-4 text-light-coffee" />
                {property.features.bathrooms} baths
              </span>
            )}
          </div>
        )}

        <Link
          to={`/property/${property.id}`}
          className="mt-auto inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 font-semibold text-white transition-colors hover:bg-dark-green focus-visible:bg-dark-green"
        >
          View property
        </Link>
      </div>
    </article>
  );
};

export default PropertyCard;
