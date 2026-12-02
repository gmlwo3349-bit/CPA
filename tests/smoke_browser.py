"""Offline Chromium smoke tests (synthetic fixtures only; never uses a real Supabase account).

Install: pip install playwright && python -m playwright install chromium
Run: python tests/smoke_browser.py
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML=(Path(__file__).resolve().parents[1]/"index.html").read_text(encoding="utf-8")

def fixture(n=61):
    return [dict(id=f"synthetic-{i}",subject="재무관리",subsubject="APT",
      statement=f"검사 문제 {i}",explanation="설명",oxMode=True,
      correctAnswer="X",actualJudgment="X",nextReview="2026-12-01",
      reviewCount=2,reviewHistory=[dict(date="2026-11-30",result="오답")],
      importance="중",finalNote=False,memoryPlan=dict(kind="spaced5-v72",active=True))
      for i in range(n)]

def one(browser,width):
    page=browser.new_page(viewport=dict(width=width,height=850),locale="ko-KR")
    errs=[]
    page.on("pageerror",lambda e: errs.append(str(e)))
    page.on("dialog",lambda d: d.dismiss())
    page.route("**/*",lambda r:r.abort())
    page.evaluate("""() => {
      function store(){const m=new Map();return {getItem:k=>m.get(String(k))??null,
      setItem:(k,v)=>m.set(String(k),String(v)),removeItem:k=>m.delete(String(k)),
      clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size}}}
      Object.defineProperty(window,'localStorage',{value:store(),configurable:true});
      Object.defineProperty(window,'sessionStorage',{value:store(),configurable:true});
    }""")
    page.set_content(HTML,wait_until="domcontentloaded",timeout=45000)
    page.wait_for_timeout(300)
    assert not errs, errs
    page.evaluate("(rows)=>{state.mistakes=rows;renderMistakes()}",fixture())
    q=page.evaluate("()=>{const q=cpaV1222FairQueue(state.mistakes.slice());return [q.length,new Set(q.map(x=>x.id)).size]}")
    assert q==[61,61],q
    page.evaluate("()=>{document.querySelector('#reviewFilter').value='all';renderReviewCard()}")
    before=page.evaluate("""()=>{
      const m=state.mistakes.find(x=>x.id===activeReviewId);
      return {id:m.id,note:m.finalNote,reviewCount:m.reviewCount,
        nextReview:m.nextReview,history:JSON.stringify(m.reviewHistory)}; }""")
    page.locator("#cpaV1222ToggleNote").evaluate("(el)=>el.click()")
    after=page.evaluate("""(id)=>{
      const m=state.mistakes.find(x=>x.id===id);
      return {id:m.id,note:m.finalNote,reviewCount:m.reviewCount,
        nextReview:m.nextReview,history:JSON.stringify(m.reviewHistory)}; }""",before["id"])
    assert before["note"]!=after["note"]
    for k in ("id","reviewCount","nextReview","history"):assert before[k]==after[k],k
    page.locator("#v122NoteAll").evaluate("(el)=>el.click()")
    assert page.evaluate("state.mistakes.filter(m=>m.finalNote).length")==61
    page.locator("#cpaV124ExamPanel").evaluate("(el)=>el.open=true")
    page.locator("#cpaV124ExamScope").evaluate("(el)=>el.value='all'")
    snapshot=page.evaluate("JSON.stringify(state.mistakes.map(m=>[m.nextReview,m.reviewCount,m.reviewHistory]))")
    for sel in ("#cpaV124ExamStart","#cpaV124Reveal","#cpaV124Next"):
        page.locator(sel).evaluate("(el)=>el.click()")
    assert snapshot==page.evaluate("JSON.stringify(state.mistakes.map(m=>[m.nextReview,m.reviewCount,m.reviewHistory]))")
    assert not errs,errs
    page.close()
    print(f"[PASS] offline smoke {width}px: priority, FINAL NOTE, exam-day no mutation")

def main():
    with sync_playwright() as p:
        executable="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None
        browser=p.chromium.launch(headless=True,executable_path=executable,args=["--no-sandbox"])
        try:
            for width in (1360,390):one(browser,width)
        finally:browser.close()

if __name__=="__main__":main()
