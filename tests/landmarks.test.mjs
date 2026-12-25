import test from 'node:test'
import assert from 'node:assert/strict'
import {landmarks,reportedAreas} from '../app/map/landmarks.ts'
const cells=[1,2,3,4].map(column=>({column,row:1,coordinate:'0'+column+'01',title:''}))
const area={title:'Broad report',location:'approximate',status:'active',hexes:cells.slice(0,3).map(c=>c.coordinate)}
test('one centered label and a continuous perimeter replace repeated rumor pins',()=>{
 for(const scale of [.05,.4,1,2])assert.equal(landmarks(cells,[area],scale).length,0)
 const a=reportedAreas(cells,[area])
 assert.equal(a.length,1)
 assert.equal(a[0].left,88+176*.79)
 assert.equal(a[0].top,88)
 assert.equal(a[0].fill.split('Z').length-1,3)
 assert.equal(a[0].outline.split('M').length-1,14)
 assert.deepEqual(reportedAreas(cells,[{...area,status:'resolved'}]),[])
 assert.deepEqual(reportedAreas(cells,[{...area,hexes:[]}]),[])
 const staggered=[cells[0],cells[1],{column:1,row:2,coordinate:'0102',title:''}]
 const triangle=reportedAreas(staggered,[{...area,hexes:staggered.map(c=>c.coordinate)}])[0]
 assert.equal(triangle.outline.split('M').length-1,12)
})
test('a low zoom group retains every cell and overlapping report, excluding closed leads',()=>{
 const other={title:'Place',hexes:[area.hexes[0]]}
 const past={title:'Resolved',status:'resolved',hexes:['0401']}
 const groups=landmarks(cells,[{...area,location:'known'},other,past],.1)
 assert.equal(groups.length,1)
 assert.equal(groups[0].records.size,2)
 assert.equal(groups[0].cells.length,3)
 assert.equal(groups[0].label,'')
})
test('an unmapped report creates no point',()=>{
 assert.equal(landmarks(cells,[{...area,hexes:[]}],1).length,0)
})
