export default function EmptyState({ icon: Icon, title, description, action, className = "" }) {
  return (
    <div className={`card flex flex-col items-center px-6 py-14 text-center ${className}`}>
      {Icon && (
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-light text-sage-dark">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-xl font-semibold">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-navy-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
