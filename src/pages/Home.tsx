import React, { Fragment, useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProperty } from '../contexts/PropertyContext';
import type { Property, PropertyFilters } from '../contexts/PropertyContext';
import {
  Search,
  Megaphone,
  Pause,
  Play,
  MapPin,
  Building,
  Landmark,
  Store,
  Home as HomeIcon,
  Calendar,
  CreditCard,
  Shield,
  CheckCircle2,
  Star,
  Quote,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import SearchFilters from '../components/SearchFilters';
import PropertyCard from '../components/PropertyCard';
import NewsUpdatesSection from '../components/NewsUpdatesSection';
import { useExchangeRate } from '../hooks/useExchangeRate';
import { requireSupabase } from '../lib/supabase';

const propertyImages = [
  { url: 'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg', alt: 'Modern House', label: 'Modern House', title: 'A Better Place to Call Home', description: 'Explore welcoming homes and find the right space for your next chapter.' },
  { url: 'https://images.pexels.com/photos/1396122/pexels-photo-1396122.jpeg', alt: 'Luxury Duplex', label: 'Luxury Duplex', title: 'Room to Live a Little Bigger', description: 'Discover elegant homes designed for comfort, family, and everything ahead.' },
  { url: 'https://images.pexels.com/photos/2121121/pexels-photo-2121121.jpeg', alt: 'Land for Sale', label: 'Land for Sale', title: 'Build Your Vision from the Ground Up', description: 'Find land with the potential to become your home or your next investment.' },
  { url: 'https://images.pexels.com/photos/323780/pexels-photo-323780.jpeg', alt: 'Commercial Shop', label: 'Commercial Shop', title: 'Make Space for Your Business', description: 'Explore commercial properties in locations that help your business grow.' },
  { url: 'https://images.pexels.com/photos/164336/pexels-photo-164336.jpeg', alt: 'Open Green Land', label: 'Open Green Land', title: 'Find Space for What Comes Next', description: 'Discover open land and start planning a place that is truly your own.' },
  { url: 'https://images.pexels.com/photos/248771/pexels-photo-248771.jpeg', alt: 'Empty Plot', label: 'Empty Plot', title: 'Your Plans Deserve the Perfect Plot', description: 'Browse available plots and take the first step toward building your future.' },
  { url: 'https://images.pexels.com/photos/325944/pexels-photo-325944.jpeg', alt: 'Farmland', label: 'Farmland', title: 'Grow Your Next Opportunity', description: 'Explore farmland with room for new ideas, steady growth, and lasting value.' },
  { url: 'https://images.pexels.com/photos/259588/pexels-photo-259588.jpeg', alt: 'Dry Land', label: 'Dry Land', title: 'Invest in Land with Potential', description: 'Find land to match your plans, from a future build to a long-term investment.' },
  { url: 'https://images.pexels.com/photos/264636/pexels-photo-264636.jpeg', alt: 'Shop Front', label: 'Shop Front', title: 'Put Your Business in the Right Place', description: 'Find a shopfront that helps you welcome customers and reach more people.' },
  { url: 'https://images.pexels.com/photos/264507/pexels-photo-264507.jpeg', alt: 'Retail Store', label: 'Retail Store', title: 'Discover a Space Ready for Business', description: 'Browse retail spaces and find the right setting for your next big move.' },
];

const howItWorksSteps = [
  { icon: Search, title: 'Search', description: 'Filter by type, location, price & amenities to find your match.', delay: '0' },
  { icon: MapPin, title: 'View', description: 'Browse listings, view photos & map locations before you visit.', delay: '100' },
  { icon: Calendar, title: 'Schedule', description: 'Book viewings at your convenience with owners or agents.', delay: '200' },
  { icon: CreditCard, title: 'Secure Pay', description: 'Pay safely through escrow. Funds released when you’re satisfied.', delay: '300' },
];

const whyChooseUs = [
  { icon: Shield, title: 'Secure Escrow', description: 'Your money is held safely until the deal is complete.', color: 'text-gold' },
  { icon: CheckCircle2, title: 'Verified Listings', description: 'Listings are checked for accuracy and legitimacy.', color: 'text-gold' },
  { icon: MapPin, title: 'Map & Location', description: 'See every property on the map and explore neighborhoods.', color: 'text-gold' },
  { icon: Sparkles, title: 'Dedicated Support', description: 'Get help from our team throughout your journey.', color: 'text-gold' },
];

interface FeaturedLocation {
  name: string;
  count: number;
}

interface Testimonial {
  quote: string;
  author: string;
  role: string;
  rating: number;
}

interface HomeStat {
  value: string;
  label: string;
}

interface TickerAnnouncement {
  id: string;
  title: string;
}

interface TickerListing {
  id: string;
  title: string;
  location: { city?: string; state?: string } | null;
  price: { ngn?: number } | null;
}

function getFeaturedLocations(properties: Property[]): FeaturedLocation[] {
  const counts = new Map<string, number>();
  properties.forEach((property) => {
    counts.set(property.location.city, (counts.get(property.location.city) || 0) + 1);
  });
  return Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((first, second) => second.count - first.count)
    .slice(0, 4);
}

function getTestimonials(): Testimonial[] {
  return [];
}

function getHomeStats(): HomeStat[] {
  return [];
}

const HomePage: React.FC = () => {
  const { properties } = useProperty();
  const navigate = useNavigate();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [tickerAnnouncements, setTickerAnnouncements] = useState<TickerAnnouncement[]>([]);
  const [tickerListings, setTickerListings] = useState<TickerListing[]>([]);
  const [tickerDataLoading, setTickerDataLoading] = useState(true);
  const [tickerPaused, setTickerPaused] = useState(false);
  const {
    rate: exchangeRate,
    fetchedAt: exchangeRateFetchedAt,
    available: exchangeRateAvailable,
    isLoading: exchangeRateLoading,
  } = useExchangeRate();
  const featuredProperties = useMemo(
    () => [...properties]
      .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt))
      .slice(0, 6),
    [properties]
  );
  const featuredLocations = useMemo(() => getFeaturedLocations(properties), [properties]);
  const testimonials = getTestimonials();
  const stats = getHomeStats();

  useEffect(() => {
    let active = true;

    const loadTickerData = async () => {
      try {
        const client = requireSupabase();
        const [announcementsResult, listingsResult] = await Promise.all([
          client
            .from('announcements')
            .select('id,title,published_at')
            .eq('status', 'published')
            .order('published_at', { ascending: false })
            .limit(3),
          client
            .from('properties')
            .select('id,title,location,price,created_at')
            .eq('approval_status', 'approved')
            .order('created_at', { ascending: false })
            .limit(5),
        ]);
        if (announcementsResult.error) {
          console.error('Could not load homepage announcements.', announcementsResult.error);
        }
        if (listingsResult.error) {
          console.error('Could not load homepage approved listings.', listingsResult.error);
        }

        if (active) {
          setTickerAnnouncements(announcementsResult.error ? [] : (announcementsResult.data || []) as TickerAnnouncement[]);
          setTickerListings(listingsResult.error ? [] : (listingsResult.data || []) as TickerListing[]);
        }
      } catch (error) {
        console.error('Could not load homepage ticker updates.', error);
      } finally {
        if (active) setTickerDataLoading(false);
      }
    };

    void loadTickerData();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % propertyImages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const goToPrev = () => setCurrentSlide((prev) => (prev - 1 + propertyImages.length) % propertyImages.length);
  const goToNext = () => setCurrentSlide((prev) => (prev + 1) % propertyImages.length);

  const handleSearch = (filters: PropertyFilters) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        if (value.length > 0) params.set(key, value.join(','));
      } else if (value) params.set(key, String(value));
    });
    navigate(params.toString() ? `/properties?${params.toString()}` : '/properties');
  };

  const propertyTypes = [
    { value: 'house', label: 'Houses', icon: HomeIcon },
    { value: 'apartment', label: 'Apartments', icon: Building },
    { value: 'land', label: 'Land', icon: Landmark },
    { value: 'commercial', label: 'Commercial', icon: Store },
  ];

  const tickerItems = useMemo(() => {
    const items: { key: string; to: string; text: string }[] = [];

    if (exchangeRateAvailable && exchangeRateFetchedAt) {
      const updatedAt = new Date(exchangeRateFetchedAt);
      if (Number.isFinite(updatedAt.getTime())) {
        const updatedText = updatedAt.toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
        items.push({
          key: 'exchange-rate',
          to: '/news',
          text: `USD/NGN ≈ ₦${exchangeRate.toLocaleString('en-NG', { maximumFractionDigits: 2 })} · updated ${updatedText}`,
        });
      }
    }

    tickerAnnouncements.forEach((announcement) => {
      items.push({
        key: `announcement-${announcement.id}`,
        to: `/news#announcement-${announcement.id}`,
        text: `Announcement: ${announcement.title}`,
      });
    });

    tickerListings.forEach((listing) => {
      const ngnPrice = Number(listing.price?.ngn);
      if (!Number.isFinite(ngnPrice)) return;
      const location = [listing.location?.city, listing.location?.state].filter(Boolean).join(', ') || 'location not specified';
      items.push({
        key: `listing-${listing.id}`,
        to: `/property/${listing.id}`,
        text: `New: ${listing.title} in ${location} from ₦${ngnPrice.toLocaleString('en-NG', { maximumFractionDigits: 0 })}`,
      });
    });

    return items;
  }, [exchangeRate, exchangeRateAvailable, exchangeRateFetchedAt, tickerAnnouncements, tickerListings]);

  const tickerLoading = tickerDataLoading || exchangeRateLoading;
  const renderTickerCopy = (isDuplicate: boolean) => (
    <div className="home-ticker-copy" aria-hidden={isDuplicate}>
      {tickerItems.map((item) => (
        <Fragment key={item.key}>
          <Link to={item.to} tabIndex={isDuplicate ? -1 : undefined} className="home-ticker-link">
            {item.text}
          </Link>
          <span className="home-ticker-separator" aria-hidden="true">·</span>
        </Fragment>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden">
      <div
        className="home-ticker-region bg-warm-ivory px-3 py-2 sm:px-4"
        role="region"
        aria-label="Latest news and market updates"
      >
        <div className="home-ticker">
          <div className="home-ticker-label">
            <Megaphone className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>LATEST</span>
          </div>
          <div className="home-ticker-viewport">
            {tickerLoading ? (
              <span className="home-ticker-placeholder">Loading latest updates…</span>
            ) : tickerItems.length === 0 ? (
              <span className="home-ticker-placeholder">Live updates are currently unavailable.</span>
            ) : (
              <div className={`home-ticker-track${tickerItems.length > 1 ? '' : ' is-static'}${tickerPaused ? ' is-paused' : ''}`}>
                {renderTickerCopy(false)}
                {renderTickerCopy(true)}
              </div>
            )}
          </div>
          {!tickerLoading && tickerItems.length > 1 && (
            <button
              type="button"
              className="home-ticker-toggle"
              onClick={() => setTickerPaused((paused) => !paused)}
              aria-label={tickerPaused ? 'Play latest updates ticker' : 'Pause latest updates ticker'}
              aria-pressed={tickerPaused}
            >
              {tickerPaused
                ? <Play className="h-4 w-4" aria-hidden="true" />
                : <Pause className="h-4 w-4" aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>

      {/* Hero */}
      <section className="relative w-full h-[420px] md:h-[520px] flex items-center justify-center bg-white">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden">
          {propertyImages.map((img, idx) => (
            <img
              key={img.url}
              src={img.url}
              alt={img.alt}
              className={`absolute top-0 left-0 w-full h-full object-cover transition-opacity duration-1000 ${idx === currentSlide ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
            />
          ))}
          <div className="absolute inset-0 z-20 bg-gradient-to-r from-black/70 via-black/45 to-black/25" />
        </div>
        <button onClick={goToPrev} className="absolute left-4 top-1/2 -translate-y-1/2 z-40 rounded-full bg-transparent p-2.5 text-white shadow-xl transition-transform hover:scale-110 hover:bg-transparent active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Previous"><span className="text-xl drop-shadow-md">&#8592;</span></button>
        <button onClick={goToNext} className="absolute right-4 top-1/2 -translate-y-1/2 z-40 rounded-full bg-transparent p-2.5 text-white shadow-xl transition-transform hover:scale-110 hover:bg-transparent active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="Next"><span className="text-xl drop-shadow-md">&#8594;</span></button>
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-30">
          {propertyImages.map((slide, idx) => (
            <button key={slide.url} onClick={() => setCurrentSlide(idx)} className={`h-2 rounded-full transition-all duration-300 ${idx === currentSlide ? 'w-8 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'}`} aria-label={`Go to slide ${idx + 1}: ${slide.label}`} aria-current={idx === currentSlide ? 'true' : undefined} />
          ))}
        </div>
        <div className="relative z-30 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center justify-center h-full" aria-live="polite">
          <h1 key={currentSlide} className="text-4xl md:text-6xl font-bold mb-4 text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)] opacity-0 animate-fade-in-up animate-delay-100 animate-fill-both">
            {propertyImages[currentSlide].title}
          </h1>
          <p key={`description-${currentSlide}`} className="text-lg md:text-2xl mb-8 text-white font-medium drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] opacity-0 animate-fade-in-up animate-delay-300 animate-fill-both max-w-2xl">
            {propertyImages[currentSlide].description}
          </p>
          <div className="max-w-4xl w-full opacity-0 animate-fade-in-up animate-delay-500 animate-fill-both">
            <SearchFilters onSearch={handleSearch} variant="hero" />
          </div>
        </div>
      </section>

      <NewsUpdatesSection compact />

      {/* How it works */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-bold text-ink mb-3 opacity-0 animate-fade-in-up animate-fill-both">How It Works</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto opacity-0 animate-fade-in-up animate-delay-100 animate-fill-both">From search to keys in four simple steps</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {howItWorksSteps.map((step, i) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="relative text-center group opacity-0 animate-fade-in-up animate-fill-both"
                  style={{ animationDelay: `${300 + i * 100}ms` }}
                >
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gold/15 text-gold mb-4 group-hover:bg-navy group-hover:text-white transition-all duration-300 group-hover:scale-110">
                    <Icon className="h-8 w-8" />
                  </div>
                  <h3 className="text-lg font-semibold text-ink mb-2">{step.title}</h3>
                  <p className="text-gray-600 text-sm">{step.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why choose us */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-bold text-ink mb-3">Why Choose Habixa Properties</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">We make property search and purchase simple and secure</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {whyChooseUs.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white p-6 rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border border-gray-100"
                >
                  <div className={`inline-flex p-3 rounded-xl bg-gray-50 ${item.color}`}>
                    <Icon className="h-7 w-7" />
                  </div>
                  <h3 className="text-lg font-semibold text-ink mt-4 mb-2">{item.title}</h3>
                  <p className="text-gray-600 text-sm">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Property types */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-ink mb-4">Browse by Property Type</h2>
            <p className="text-lg text-gray-600">Find the perfect property that matches your needs</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {propertyTypes.map((type) => {
              const Icon = type.icon;
              return (
                <Link
                  key={type.value}
                  to={`/properties?type=${type.value}`}
                  className="bg-white hover:bg-white p-6 rounded-2xl shadow-sm hover:shadow-lg transition-all duration-300 text-center group border border-transparent hover:border-gold/40 hover:-translate-y-1"
                >
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gold/15 text-gold group-hover:scale-110 group-hover:bg-navy group-hover:text-white transition-all duration-300">
                    <Icon className="h-7 w-7" />
                  </div>
                  <h3 className="text-lg font-semibold text-ink mt-4">{type.label}</h3>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured locations */}
      <section className="py-16 bg-gradient-to-br from-primary/5 to-accent/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-ink mb-2">Popular Locations</h2>
            <p className="text-gray-600">Explore properties in Nigeria’s top cities</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {featuredLocations.map((loc) => (
              <Link
                key={loc.name}
                to={`/properties/location/${encodeURIComponent(loc.name)}`}
                className="bg-white/80 backdrop-blur rounded-xl p-5 border border-gray-100 hover:border-primary/30 hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 text-center"
              >
                <MapPin className="h-8 w-8 text-primary mx-auto mb-2" />
                <h3 className="font-semibold text-ink">{loc.name}</h3>
                <p className="text-sm text-gray-500">{loc.count.toLocaleString()} listings</p>
              </Link>
            ))}
            {featuredLocations.length === 0 && (
              <p className="col-span-full py-8 text-center text-gray-500">Locations will appear when listings are available.</p>
            )}
          </div>
        </div>
      </section>

      {/* Featured properties */}
      <section className="py-20 bg-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-ink mb-4">Featured Properties</h2>
            <p className="text-lg text-gray-600">Handpicked properties for you</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredProperties.map((property, index) => (
              <PropertyCard key={property.id} property={property} animationIndex={index} />
            ))}
          </div>
          <div className="text-center mt-12">
            <Link to="/properties" className="inline-flex items-center gap-2 bg-primary text-white hover:text-white px-8 py-3 rounded-xl hover:bg-dark-green focus-visible:bg-dark-green transition-colors font-medium">
              View All Properties <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-ink mb-2">What Our Users Say</h2>
            <p className="text-gray-600">Trusted by buyers, agents, and investors across Nigeria</p>
          </div>
          <div className="relative overflow-hidden w-full py-4 -mx-4 px-4 sm:mx-0 sm:px-0">
            {/* Gradient overlays to smooth the edges of the slider */}
            <div className="absolute top-0 bottom-0 left-0 w-16 bg-gradient-to-r from-white to-transparent z-10 pointer-events-none hidden md:block"></div>
            <div className="absolute top-0 bottom-0 right-0 w-16 bg-gradient-to-l from-white to-transparent z-10 pointer-events-none hidden md:block"></div>
            
            <div className="flex gap-8 animate-ticker">
              {[...testimonials, ...testimonials].map((t, index) => (
                <div key={`${t.author}-${index}`} className="bg-gray-50 rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-lg transition-shadow w-[300px] md:w-[400px] flex-shrink-0 cursor-default">
                  <Quote className="h-10 w-10 text-primary/30 mb-4" />
                  <p className="text-gray-700 mb-4 line-clamp-4">&ldquo;{t.quote}&rdquo;</p>
                  <div className="flex items-center gap-1 mb-2">
                    {Array.from({ length: t.rating }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="font-semibold text-ink">{t.author}</p>
                  <p className="text-sm text-gray-500">{t.role}</p>
                </div>
              ))}
              {testimonials.length === 0 && (
                <p className="w-full py-8 text-center text-gray-500">Testimonials will appear here when available.</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 bg-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {stats.map((stat) => (
              <div key={stat.label} className="hover:scale-105 transition-transform duration-300">
                <div className="text-3xl md:text-4xl font-bold mb-1">{stat.value}</div>
                <div className="text-white/90 text-sm md:text-base">{stat.label}</div>
              </div>
            ))}
            {stats.length === 0 && (
              <p className="col-span-full py-4 text-center text-white/80">Statistics will appear when verified platform data is available.</p>
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-gradient-to-r from-primary to-secondary">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Ready to Find Your Property?</h2>
          <p className="text-white/90 text-lg mb-8">Start searching or create an account to list your property.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/properties" className="inline-flex items-center justify-center gap-2 bg-white text-primary px-8 py-3 rounded-xl font-semibold hover:bg-gray-100 transition-colors">
              Browse Properties <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/register" className="inline-flex items-center justify-center gap-2 bg-gold text-navy px-8 py-3 rounded-xl font-semibold hover:bg-gold-hover transition-colors">
              Create Free Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
