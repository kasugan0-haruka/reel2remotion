import { memo, useState } from 'react'
import { Copy, Check, FileCode2 } from 'lucide-react'

const syntax =
  /(\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:const|let|import|interface|type|export|function|return|from|as|if|else)\b|\b\d+(?:\.\d+)?\b)/g
function color(token: string) {
  if (token.startsWith('//')) return 'comment'
  if (/^['"]/.test(token)) return 'string'
  return /^\d/.test(token) ? 'number' : 'keyword'
}

export const Source = memo(function Source({ code }: { code: string }) {
  const [state, setState] = useState('Copy code')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setState('Copied')
    } catch {
      const area = document.createElement('textarea')
      area.value = code
      document.body.appendChild(area)
      area.select()
      setState(document.execCommand('copy') ? 'Copied' : 'Select text to copy')
      area.remove()
    }
    setTimeout(() => setState('Copy code'), 1900)
  }
  return (
    <div className="source">
      <div className="filebar">
        <FileCode2 size={16} />
        src/Launch.tsx
        <button onClick={copy}>
          {state === 'Copied' ? <Check /> : <Copy />}
          {state}
        </button>
      </div>
      <pre>
        <code>
          {code.split('\n').map((line, i) => (
            <div key={i}>
              {line.split(syntax).map((s, j) =>
                j % 2 ? (
                  <span key={j} className={color(s)}>
                    {s}
                  </span>
                ) : (
                  s
                ),
              )}
              {'\n'}
            </div>
          ))}
        </code>
      </pre>
    </div>
  )
})
