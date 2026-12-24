import { Component, type ErrorInfo, type ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  hasError: boolean
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Log error details only to the console so technical stack traces are never shown to users
    console.error('Unhandled page error:', error, info)
    document.title = 'Something went wrong · TeleVital'
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col bg-cream text-ink">
          <header className="px-5 py-6 sm:px-8">
            <div className="mx-auto max-w-7xl">
              {/* Plain link resets the broken route without relying on crashed router context */}
              <a
                href="/"
                className="inline-block font-serif text-3xl font-bold tracking-tight text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                TeleVital
              </a>
            </div>
          </header>

          <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
            <div
              role="alert"
              className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-xs sm:p-8"
            >
              <h1 className="font-serif text-3xl font-normal text-ink">
                Something went wrong
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                An unexpected problem stopped this page from loading. Reload to
                try again, or go back to the start page.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Reload page
                </button>
                <a
                  href="/"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 bg-cream px-6 py-2.5 text-sm font-semibold text-ink transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Back to home
                </a>
              </div>
            </div>
          </main>

          <footer className="px-5 py-6 text-center text-xs text-muted">
            © TeleVital
          </footer>
        </div>
      )
    }

    return this.props.children
  }
}
