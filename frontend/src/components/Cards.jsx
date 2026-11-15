// Facility and trainer cards (Facilities page, Trainers page)
import { Link } from 'react-router';
import { ItemImage } from './ui';
import { categoryLabel, formatPrice, hoursLabel } from '../utils/format';

function CardShell({ image, imageAlt, badge, portrait, title, text, meta, price, priceUnit, bookUrl, bookLabel }) {
  return (
    <article className="card">
      <div className="relative">
        <ItemImage src={image} alt={imageAlt} className={portrait ? 'aspect-[4/3.4] [&_img]:object-[center_25%]' : 'aspect-[16/10]'} />
        <span className="badge absolute left-3.5 top-3.5 bg-navy-950/80 backdrop-blur">{badge}</span>
      </div>
      <div className="flex flex-1 flex-col px-[22px] pb-[22px] pt-5">
        <h3 className="mb-1.5 text-2xl">{title}</h3>
        <p className="mb-3 text-[0.95rem] text-muted">{text}</p>
        <div className="mb-3 text-sm text-muted">{meta}</div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3.5">
          <span className="font-display text-[1.7rem] font-bold leading-none">
            {price} <small className="font-sans text-sm font-medium text-muted">/ {priceUnit}</small>
          </span>
          <Link to={bookUrl} className="btn btn-primary btn-small">{bookLabel}</Link>
        </div>
      </div>
    </article>
  );
}

export function FacilityCard({ facility }) {
  return (
    <CardShell
      image={facility.imageUrl}
      imageAlt={facility.name}
      badge={categoryLabel(facility.category)}
      title={facility.name}
      text={facility.description}
      meta={'Open ' + hoursLabel(facility.openHour, facility.closeHour)}
      price={formatPrice(facility.pricePerHour)}
      priceUnit="hour"
      bookUrl={'/booking?type=facility&id=' + facility.id}
      bookLabel="Book Now"
    />
  );
}

export function TrainerCard({ trainer }) {
  return (
    <CardShell
      portrait
      image={trainer.imageUrl}
      imageAlt={'Portrait of ' + trainer.name}
      badge={trainer.specialty}
      title={trainer.name}
      text={trainer.bio}
      meta={'Available ' + hoursLabel(trainer.openHour, trainer.closeHour)}
      price={formatPrice(trainer.pricePerSession)}
      priceUnit="session"
      bookUrl={'/booking?type=trainer&id=' + trainer.id}
      bookLabel="Book session"
    />
  );
}
