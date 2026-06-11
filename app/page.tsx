export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 32, maxWidth: 820 }}>
      <h1>AFS MCP</h1>
      <p>
        MCP endpoint: <code>/api/mcp</code>
      </p>
      <p>
        Use Streamable HTTP from an MCP client. The server exposes fast search
        tools over pre-indexed Arbetsmiljoverket AFS material.
      </p>
    </main>
  );
}
