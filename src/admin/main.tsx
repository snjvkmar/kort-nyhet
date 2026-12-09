import { render } from 'preact';
import { strings } from '../shared/strings';

function App() {
  return <h1>{strings.adminTitle}</h1>;
}

render(<App />, document.getElementById('app')!);
