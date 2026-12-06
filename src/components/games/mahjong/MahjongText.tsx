import React from 'react';
import { StyleSheet } from 'react-native';
import { ThemedText, type ThemedTextProps } from '../../ui/ThemedText';
import { useTheme } from '../../../theme/ThemeProvider';

/** Keep game instructions readable even in decorative themes. */
export function MahjongText({variant='body',style,...rest}:ThemedTextProps){
 const {theme}=useTheme();
 const custom=StyleSheet.flatten(style) ?? {};
 const fontSize=Math.max(variant==='caption'?14:16,custom.fontSize ?? (variant==='heading'?24:16));
 return <ThemedText {...rest} variant={variant} style={[style,{fontFamily:'Inter',fontSize,lineHeight:Math.round(fontSize*1.4),color:custom.color ?? theme.colors.text,fontWeight:custom.fontWeight ?? (variant==='heading'?'700':'500')}]} />;
}
