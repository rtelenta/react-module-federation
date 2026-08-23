import { Component, type ReactNode } from 'react'

type Props = { name: string; children: ReactNode }
type State = { hasError: boolean }

export default class RemoteBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    console.error(`Failed to load remote "${this.props.name}"`, error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <p role="alert">
          Couldn't load the {this.props.name} microfrontend. Is it running?
        </p>
      )
    }
    return this.props.children
  }
}
