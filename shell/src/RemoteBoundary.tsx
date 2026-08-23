import { Component, type ReactNode } from 'react'
import { Alert } from '@heroui/react'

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
        <Alert status="danger" className="my-4">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Couldn't load the {this.props.name} microfrontend</Alert.Title>
            <Alert.Description>Is it running?</Alert.Description>
          </Alert.Content>
        </Alert>
      )
    }
    return this.props.children
  }
}
