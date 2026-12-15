import React from 'react';
import { View } from 'react-native';
import type { ArtilleryWeapon } from '../../../engines/artillery';
/** Platform-independent geometry; labels and ammo belong to the parent button. */
export default function PayloadIcon({ weapon, color }: {
    weapon: ArtilleryWeapon;
    color: string;
}) {
    const line = (key: string, x: number, y: number, length: number, angle: number, thickness = 2) => <View key={key} style={{ position: 'absolute', left: x, top: y, width: length, height: thickness, borderRadius: 1, backgroundColor: color, transformOrigin: 'left center', transform: [{ rotate: `${angle}deg` }] }}/>;
    const shell = (key: string, x: number, y: number, width: number, height: number) => <View key={key} style={{ position: 'absolute', left: x, top: y, width, height, borderTopLeftRadius: width / 2, borderTopRightRadius: width / 2, borderBottomLeftRadius: 1, borderBottomRightRadius: 1, backgroundColor: color }}/>;
    let drawing: React.ReactNode;
    switch (weapon) {
        case 'watermelon':
            drawing=<View style={{width:21,height:21,borderRadius:11,backgroundColor:'#2e9e5d',borderWidth:2,borderColor:'#105534',alignItems:'center',justifyContent:'center'}}><View style={{width:14,height:14,borderRadius:8,backgroundColor:'#f54f83',borderWidth:1,borderColor:'#f5dfab'}}/></View>;break;
        case 'grenade':
            drawing = <><View style={{ position: 'absolute', left: 5, top: 7, width: 14, height: 16, borderRadius: 5, borderWidth: 2, borderColor: color }}/>{line('middle', 12, 8, 13, 90, 1)}{line('segment1', 6, 12, 12, 0, 1)}{line('segment2', 6, 17, 12, 0, 1)}{line('cap', 9, 4, 7, 0, 3)}<View style={{ position: 'absolute', left: 15, top: 1, width: 6, height: 6, borderRadius: 3, borderWidth: 2, borderColor: color }}/>{line('lever', 17, 6, 9, 65, 2)}</>;
            break;
        case 'bunker':
            drawing = <>{line('cover', 1, 8, 22, 0, 3)}{line('ground', 1, 20, 22, 0)}{shell('body', 9, 1, 6, 14)}<View style={{ position: 'absolute', left: 7, top: 14, width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: color }}/></>;
            break;
        case 'shellshock':
            drawing = <>{shell('parent', 9, 1, 6, 7)}{line('splitL', 10, 9, 8, 145)}{line('splitR', 14, 9, 8, 35)}{[2, 7, 12, 17, 22].map((x, i) => shell(`child${i}`, x - 1, 15 + (i % 2) * 3, 3, 5))}</>;
            break;
        case 'guided':
            drawing=<>{shell('body',9,2,6,16)}{line('finL',8,12,7,120)}{line('finR',15,12,7,60)}<View style={{position:'absolute',left:9,top:20,width:6,height:3,backgroundColor:color,opacity:.5}}/></>;break;
        case 'hellfire':
            drawing = <>{line('wing', 1, 5, 22, 0, 3)}{line('body', 11, 1, 9, 90, 3)}{line('tail', 6, 2, 11, 0)}{line('lockL', 4, 16, 5, 0)}{line('lockR', 16, 16, 5, 0)}<View style={{ position: 'absolute', left: 9, top: 13, width: 7, height: 7, borderRadius: 4, borderWidth: 2, borderColor: color }}/>{line('lockB', 12, 20, 4, 90)}</>;
            break;
        case 'airstrike':
            drawing=<>{[3,10,17].map((x,i)=><View key={x} style={{position:'absolute',left:x,top:i===1?5:2,width:4,height:14}}><View style={{position:'absolute',left:1,top:0,width:2,height:4,backgroundColor:color,opacity:.5}}/><View style={{position:'absolute',left:0,top:5,width:4,height:7,borderRadius:1,backgroundColor:color}}/><View style={{position:'absolute',left:0,top:12,width:0,height:0,borderLeftWidth:2,borderRightWidth:2,borderTopWidth:4,borderLeftColor:'transparent',borderRightColor:'transparent',borderTopColor:color}}/></View>)}</>;break;
        case 'shell':
            drawing = <>{shell('body', 8, 3, 8, 16)}{line('base', 6, 20, 12, 0)}<View style={{ position: 'absolute', left: 10, top: 7, width: 2, height: 6, borderRadius: 1, backgroundColor: '#FFFFFF88' }}/></>;
            break;
        case 'burst':
            drawing = <>{shell('a', 2, 10, 5, 10)}{shell('b', 9, 3, 6, 13)}{shell('c', 17, 10, 5, 10)}{line('spark1', 3, 3, 4, 45)}{line('spark2', 19, 3, 4, 135)}</>;
            break;
        case 'quake':
            drawing = <>{line('a', 1, 6, 8, 24)}{line('b', 8, 9, 7, -48)}{line('c', 13, 4, 10, 17)}{line('d', 13, 5, 6, 100, 3)}{line('e', 12, 11, 6, 38, 3)}{line('f', 17, 15, 7, 125, 3)}{line('ground', 1, 22, 22, 0)}</>;
            break;
        case 'heavy':
            drawing = <><View style={{ position: 'absolute', left: 5, top: 2, width: 14, height: 18, borderTopLeftRadius: 7, borderTopRightRadius: 7, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, borderWidth: 3, borderColor: color }}/>{line('belt', 5, 14, 14, 0, 3)}{line('base', 3, 22, 18, 0, 2)}</>;
            break;
        case 'drill':
            drawing = <><View style={{ position: 'absolute', left: 6, top: 1, width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderBottomWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color }}/>{line('a', 6, 11, 13, 0, 3)}{line('b', 7, 15, 11, 0, 3)}{line('c', 8, 19, 9, 0, 3)}{line('shaft', 11, 9, 13, 90, 2)}</>;
            break;
        case 'emp':
            drawing = <><View style={{ position: 'absolute', left: 1, top: 1, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: color }}/><View style={{ position: 'absolute', left: 6, top: 6, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: color }}/><View style={{ position: 'absolute', left: 10, top: 10, width: 4, height: 4, borderRadius: 2, backgroundColor: color }}/></>;
            break;
        case 'ricochet':
            drawing = <>{line('floor', 1, 22, 22, 0)}{line('down', 2, 5, 16, 51)}{line('up', 12, 17, 17, -58)}<View style={{ position: 'absolute', left: 16, top: 2, width: 7, height: 7, borderTopWidth: 2, borderRightWidth: 2, borderColor: color }}/><View style={{ position: 'absolute', left: 9, top: 16, width: 5, height: 5, borderRadius: 3, backgroundColor: color }}/></>;
            break;
    }
    return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ width: 24, height: 24, flexShrink: 0 }}>{drawing}</View>;
}
