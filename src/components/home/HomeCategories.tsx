import React from 'react';
import { Link } from 'react-router-dom';
import { useShopCategories } from '../../hooks/useShopCategories';
import { getUploadUrl } from '../../utils/image';
import fallbackCategoryImage from '../../assets/categories/agri-era-natural-pest-repellent-bottle-clean.png';

const isExternalHttpsUrl = (url: string): boolean => /^https:\/\//i.test(url.trim());

export const HomeCategories: React.FC = () => {
  const { data: categories = [], isLoading, isError } = useShopCategories();

  const activeCategories = categories
    .filter((category) => category.isActive)
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

  if (isLoading) {
    return (
      <section className="home-hot-categories" id="categories" aria-labelledby="hot-categories-title">
        <div className="home-hot-categories-heading">
          <h2 id="hot-categories-title">Shop by Categories</h2>
          <span aria-hidden="true" />
        </div>
        <div className="home-hot-categories-carousel">
          <div className="home-hot-categories-rail">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="home-hot-category-card" aria-hidden="true">
                <div className="home-hot-category-image" style={{ backgroundColor: '#F1F5F9' }} />
                <h3 style={{ color: 'transparent', backgroundColor: '#F1F5F9', borderRadius: '6px' }}>Loading</h3>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (isError || activeCategories.length === 0) return null;

  return (
    <section className="home-hot-categories" id="categories" aria-labelledby="hot-categories-title">
      <div className="home-hot-categories-heading">
        <h2 id="hot-categories-title">Shop by Categories</h2>
        <span aria-hidden="true" />
      </div>

      <div className="home-hot-categories-carousel">
        <div className="home-hot-categories-rail">
          {activeCategories.map((category) => {
            const cardContent = (
              <>
                <div className="home-hot-category-image">
                  <img
                    src={getUploadUrl(category.imageUrl, fallbackCategoryImage)}
                    alt={category.name}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.src = fallbackCategoryImage;
                    }}
                  />
                </div>
                <h3>{category.name}</h3>
              </>
            );

            if (isExternalHttpsUrl(category.redirectUrl)) {
              return (
                <a
                  key={category.id}
                  href={category.redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="home-hot-category-card"
                >
                  {cardContent}
                </a>
              );
            }

            return (
              <Link
                key={category.id}
                to={category.redirectUrl || '/products'}
                className="home-hot-category-card"
              >
                {cardContent}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HomeCategories;
