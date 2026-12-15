import React from 'react';
import { OFFICIAL_SOCIAL_LINKS } from '../../utils/socialLinks';
import { WhatsAppIcon } from '../common/WhatsAppIcon';

/** Floating WhatsApp support link, shown next to the AI chat button. */
export const WhatsAppButton: React.FC = () => (
  <a
    href={OFFICIAL_SOCIAL_LINKS.whatsapp}
    target="_blank"
    rel="noreferrer"
    className="fb-whatsapp-float-btn"
    aria-label="Chat with us on WhatsApp"
    title="Chat with us on WhatsApp"
  >
    <WhatsAppIcon size={26} />
  </a>
);

export default WhatsAppButton;
