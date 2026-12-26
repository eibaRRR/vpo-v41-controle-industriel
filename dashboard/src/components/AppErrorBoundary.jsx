import React from 'react';

export default class AppErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Une section du tableau de bord n’a pas pu être affichée.', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-lg border border-coral/35 bg-danger-soft p-5" role="alert">
          <strong className="block text-sm font-semibold text-cream">Cette section n’a pas pu s’afficher.</strong>
          <p className="m-0 mt-1 text-xs leading-relaxed text-muted">
            Actualisez la page. Si le problème persiste, vérifiez les fichiers de données et les ressources du déploiement.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="rounded-md border border-line-strong bg-white px-3.5 py-1.5 text-xs font-medium text-cream transition-colors hover:bg-hover"
            >
              Réessayer cette section
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md bg-cream px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-cream-hover"
            >
              Actualiser la page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
