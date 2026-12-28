import {chromium} from 'playwright'
let b=await chromium.launch({channel:'chrome'}),p=await b.newPage({viewport:{width:680,height:380}})
p.on('pageerror',console.error)
await p.goto('http://localhost:5175/tests/course.html');await p.waitForTimeout(900)
await p.keyboard.down('Shift');await p.keyboard.down('w');await p.waitForTimeout(500);await p.keyboard.down('Space');await p.waitForTimeout(200);await p.keyboard.press('e');await p.waitForTimeout(380)
await p.screenshot({path:'/tmp/swing.png'});console.log(await p.title());await p.waitForTimeout(650);await p.keyboard.up('w');await p.waitForTimeout(1000);console.log(await p.title());await b.close()
