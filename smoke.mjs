import { chromium } from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true})
 p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:5173/')
 await p.screenshot({path:'/private/tmp/sathya-home.png'})
 await p.getByText('PLAY NOW').click()
 await p.waitForTimeout(1200)
 await p.screenshot({path:'/private/tmp/sathya-play.png'})
 await p.keyboard.press('Escape')
 await p.getByText('RESUME').click()
 await p.getByText('PLAY AGAIN').waitFor({timeout:45000})
 console.log(await p.locator('#result').innerText())
 await p.getByText('PLAY AGAIN').click()
 for(const key of ['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'])await p.keyboard.press(key)
 await p.locator('nav button').click()
 console.log(await p.locator('#result').innerText())
}finally{await b.close()}
