import Link from 'next/link'
import FollowUp from '@/components/FollowUp'

export default function LandingPage() {
  return <main style={{background:'#f3f6ef',color:'#183b2b',minHeight:'100vh',fontFamily:"'DM Sans',sans-serif",padding:'24px clamp(18px,6vw,80px)'}}>
    <nav aria-label="Main" style={{display:'flex',justifyContent:'space-between',alignItems:'center',maxWidth:1080,margin:'0 auto'}}>
      <strong style={{fontSize:26}}>Settlr</strong><Link href="/login">Sign in</Link>
    </nav>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,310px),1fr))',alignItems:'center',gap:'clamp(24px,6vw,72px)',maxWidth:1080,margin:'clamp(36px,9vw,112px) auto'}}>
      <section><h1 style={{fontSize:'clamp(40px,6vw,72px)',lineHeight:1.04,letterSpacing:'-.05em',margin:'0 0 20px'}}>Know what to ask when an invoice goes unpaid.</h1>
        <p style={{fontSize:20,lineHeight:1.5}}>Track outstanding balances, ask about a missing approval, or check payment before the next milestone. Review every WhatsApp follow-up before you send it.</p>
        <a href="#sample-invoice" style={{display:'inline-block',marginTop:18,background:'#19553c',color:'white',padding:'12px 20px',borderRadius:8}}>Try a sample invoice</a>
      </section>
      <section id="sample-invoice" aria-label="Sample invoice" tabIndex={-1}>
        <FollowUp invoice={{name:'Maya',number:'DEMO-104',balance:18750.50,dueDate:'15 Nov 2026'}} />
        <Link href="/login">Start with your own invoice</Link>
      </section>
    </div>
    <footer style={{display:'flex',flexWrap:'wrap',gap:20,maxWidth:1080,margin:'auto'}}><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/refund-policy">Refund policy</Link><Link href="/contact">Contact</Link></footer>
  </main>
}
