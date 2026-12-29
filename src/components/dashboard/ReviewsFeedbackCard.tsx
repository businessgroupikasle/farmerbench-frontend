import React from 'react';
import { ArrowRight, Star, Sprout, MessageSquare } from 'lucide-react';
import { Order, Product } from '@formerbench/shared';

interface ReviewsFeedbackCardProps {
  orders?: Order[];
  showViewAllLink?: boolean;
  onViewAllReviews: () => void;
  onEditReview?: (reviewId: string) => void;
  onWriteReview: (product?: Product | any) => void;
}

export const ReviewsFeedbackCard: React.FC<ReviewsFeedbackCardProps> = ({
  orders = [],
  showViewAllLink = true,
  onViewAllReviews,
  onWriteReview,
}) => {
  // Extract purchased products from user orders
  const purchasedProducts = orders.flatMap((o) => o.items || []);
  const firstPurchased = purchasedProducts[0];

  return (
    <div className="fb-card">
      <div className="fb-card-header">
        <h3 className="fb-card-title">Your Reviews & Feedback</h3>
        {showViewAllLink && (
          <button
            type="button"
            className="fb-card-link"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
            onClick={onViewAllReviews}
          >
            View All Reviews <ArrowRight size={14} />
          </button>
        )}
      </div>

      <div className="fb-reviews-stack">
        {firstPurchased ? (
          <div className="fb-pending-review-box">
            <div className="fb-pending-review-info">
              {firstPurchased.imageUrl ? (
                <img
                  src={firstPurchased.imageUrl}
                  alt={firstPurchased.title}
                  className="fb-pending-review-img"
                />
              ) : (
                <div className="fb-pending-review-placeholder">
                  <MessageSquare size={20} />
                </div>
              )}
              <div className="fb-pending-review-text">
                <div className="fb-pending-review-title">
                  {firstPurchased.title}
                </div>
                <div className="fb-pending-review-rating-row">
                  <div className="fb-pending-review-stars">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} size={14} />
                    ))}
                  </div>
                  <span className="fb-pending-review-prompt">
                    How was this product?
                  </span>
                </div>
              </div>
            </div>

            <button
              className="fb-btn-primary-dark fb-pending-review-btn"
              onClick={() => onWriteReview(firstPurchased)}
            >
              Write a Review
            </button>
          </div>
        ) : (
          <div style={{ padding: '1.25rem 0.5rem', textAlign: 'center' }}>
            <p style={{ fontSize: '0.825rem', color: 'var(--fb-text-muted)', marginBottom: '0.75rem' }}>
              Purchase products to share crop yield results and leave verified reviews for fellow farmers.
            </p>
            <button
              className="fb-btn-outline"
              style={{ fontSize: '0.825rem' }}
              onClick={() => onWriteReview({ title: 'AgriEra Bio Input' })}
            >
              Share Farming Experience
            </button>
          </div>
        )}

        {/* Motivational Banner */}
        <div className="fb-review-banner-footer">
          <Sprout size={16} />
          <span>Your farming experience helps other farmers choose confidently.</span>
        </div>
      </div>
    </div>
  );
};
