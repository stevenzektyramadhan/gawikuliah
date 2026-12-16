export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <section className="state-box">
      {title && <h2>{title}</h2>}
      {description && <p>{description}</p>}
      {actionLabel && onAction && (
        <button type="button" className="btn btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </section>
  );
}

export default EmptyState;
