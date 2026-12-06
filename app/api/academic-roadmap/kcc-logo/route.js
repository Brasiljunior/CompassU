export const runtime = "nodejs";
export async function GET() {
  try {
    const response = await fetch("https://styleguide.kcc.edu/uploads/kcc-color-logo-with-name.svg", {signal:AbortSignal.timeout(8000),redirect:"error"});
    if(!response.ok) return new Response(null,{status:502});
    const svg=await response.text();
    if(svg.length>500000 || !/<svg\b/i.test(svg)) return new Response(null,{status:502});
    return new Response(svg,{headers:{"Content-Type":"image/svg+xml","Cache-Control":"public, max-age=86400","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox","X-Content-Type-Options":"nosniff"}});
  } catch {return new Response(null,{status:502});}
}
