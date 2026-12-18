import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StatusBar, Alert, Animated, PanResponder, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Activity, Dumbbell, House, ListChecks, UserRound, Plus, Check } from 'lucide-react-native';
import exercises from './assets/exercicios.json';

const C={bg:'#14151D',panel:'#1B1D27',card:'#20222D',raised:'#282B38',border:'#303341',purple:'#7549FF',lav:'#C2B4FF',white:'#F5F5FA',muted:'#A1A4B2',disabled:'#686C7B',green:'#40D6A0'};
type Ex={id:string;nome:string;grupo_muscular:string;subgrupo:string|null};
type Workout={name:string;items:string[]};
type Session={start:number;name:string;sets:{exercise:string;weight:string;reps:string;done:boolean}[]};
const library=exercises as Ex[];
const groups=['Todos',...Array.from(new Set(library.map(x=>x.grupo_muscular)))];
const MAIN_TABS=[['Início',House],['Minhas fichas',ListChecks],['Criar treino',Plus],['Exercícios',Dumbbell],['Perfil',UserRound]] as const;
function PulsoApp(){
 const insets=useSafeAreaInsets();
 const {width:screenWidth}=useWindowDimensions();
 const [tab,T]=useState('Início'),[q,Q]=useState(''),[group,G]=useState('Todos'),[workouts,W]=useState<Workout[]>([]),[session,S]=useState<Session|null>(null),[elapsed,E]=useState(0),[name,N]=useState('Treino novo'),[picked,P]=useState<string[]>([]);
 const [slideX]=useState(()=>new Animated.Value(0));
 const tabIndex=MAIN_TABS.findIndex(([label])=>label===tab);
 const navigate=useCallback((next:string,direction:number)=>{
  if(next===tab)return;
  Animated.timing(slideX,{toValue:direction*screenWidth*.28,duration:130,useNativeDriver:true}).start(()=>{
   T(next);slideX.setValue(-direction*screenWidth*.28);
   Animated.spring(slideX,{toValue:0,speed:20,bounciness:3,useNativeDriver:true}).start();
  });
 },[slideX,screenWidth,tab]);
 const swipeResponder=React.useMemo(()=>PanResponder.create({
  onMoveShouldSetPanResponder:(_,g)=>tabIndex>=0&&Math.abs(g.dx)>42&&Math.abs(g.dx)>Math.abs(g.dy)*1.25,
  onPanResponderMove:(_,g)=>slideX.setValue(Math.max(-screenWidth*.35,Math.min(screenWidth*.35,g.dx*.45))),
  onPanResponderRelease:(_,g)=>{
   const nextIndex=tabIndex+(g.dx<0?1:-1);
   if(Math.abs(g.dx)>70&&nextIndex>=0&&nextIndex<MAIN_TABS.length){navigate(MAIN_TABS[nextIndex][0],g.dx<0?-1:1);}
   else Animated.spring(slideX,{toValue:0,speed:22,bounciness:4,useNativeDriver:true}).start();
  },
  onPanResponderTerminate:()=>Animated.spring(slideX,{toValue:0,speed:22,bounciness:4,useNativeDriver:true}).start(),
 }),[tabIndex,screenWidth,slideX,navigate]);
 useEffect(()=>{AsyncStorage.getItem('pulso:v1').then(v=>{if(v){const x=JSON.parse(v);W(x.workouts||[]);S(x.session||null)}}).catch(()=>{})},[]);
 useEffect(()=>{AsyncStorage.setItem('pulso:v1',JSON.stringify({workouts,session})).catch(()=>{})},[workouts,session]);
 useEffect(()=>{if(!session)return;const tick=()=>E(Math.floor((Date.now()-session.start)/1000));tick();const id=setInterval(tick,1000);return()=>clearInterval(id)},[session]);
 const fmt=(n:number)=>[Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');
 const startWorkout=useCallback((w:Workout)=>{S({start:Date.now(),name:w.name,sets:w.items.map(id=>({exercise:id,weight:'',reps:'',done:false}))});T('Treino')},[]);
 const filtered=useMemo(()=>library.filter(x=>(group==='Todos'||x.grupo_muscular===group)&&x.nome.toLowerCase().includes(q.toLowerCase())).slice(0,100),[q,group]);
 const text=(s:string,style:any={})=><Text style={{color:C.white,...style}}>{s}</Text>;
 const btn=(s:string,f:()=>void,alt=false)=><Pressable onPress={f} style={{backgroundColor:alt?C.raised:C.purple,borderRadius:15,padding:15,alignItems:'center',marginVertical:6,borderWidth:1,borderColor:C.border}}>{text(s,{fontWeight:'700'})}</Pressable>;
 const box=(content:any)=><View style={{backgroundColor:C.card,borderRadius:19,padding:15,marginBottom:11,borderColor:C.border,borderWidth:1}}>{content}</View>;
 const input=(v:string,set:(s:string)=>void,hint:string)=><TextInput value={v} onChangeText={set} placeholder={hint} placeholderTextColor={C.disabled} style={{color:C.white,backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:13,padding:14,marginVertical:6}}/>;
 const heading=(s:string,sub='')=><View style={{marginBottom:16}}>{text(s,{fontSize:28,fontWeight:'800',letterSpacing:-.5})}{sub?text(sub,{color:C.muted,marginTop:4}):null}</View>;
 const list=filtered.map(e=><Pressable key={e.id} onPress={()=>P(a=>a.includes(e.id)?a.filter(x=>x!==e.id):[...a,e.id])} style={{paddingVertical:12,borderBottomWidth:1,borderBottomColor:C.border,flexDirection:'row',justifyContent:'space-between'}}><View>{text(e.nome,{fontWeight:'600'})}{text(e.grupo_muscular+' · '+(e.subgrupo||''),{fontSize:12,color:C.muted,marginTop:4})}</View>{text(picked.includes(e.id)?'✓':tab==='Selecionar'?'+':'›',{color:C.lav,fontSize:20})}</Pressable>);
 let body:any;
 if(tab==='Exercícios'||tab==='Selecionar'){body=<>{heading(tab==='Selecionar'?'Adicionar exercícios':'Exercícios',tab==='Selecionar'?'Toque nos exercícios que deseja incluir':'500 exercícios disponíveis')}{input(q,Q,'Buscar exercício')}<ScrollView horizontal style={{maxHeight:42,marginBottom:9}}>{groups.map(g=><Pressable key={g} onPress={()=>G(g)} style={{backgroundColor:g===group?C.purple:C.raised,padding:9,borderRadius:18,marginRight:7}}>{text(g,{fontSize:12})}</Pressable>)}</ScrollView>{box(list)}{tab==='Selecionar'&&btn('Adicionar '+picked.length,()=>T('Criar treino'))}</>}
 else if(tab==='Criar treino'){body=<>{heading('Criar treino','Monte uma ficha no seu ritmo')}{input(name,N,'Nome da ficha')}{box(<>{text('Exercícios selecionados: '+picked.length,{color:C.muted})}{btn('Escolher exercícios',()=>T('Selecionar'),true)}</>)}{btn('Salvar ficha',()=>{if(!picked.length)return Alert.alert('Escolha exercícios','Selecione pelo menos um exercício.');W(a=>[...a,{name:name.trim()||'Minha ficha',items:picked}]);P([]);T('Minhas fichas');Alert.alert('Ficha salva','Ela já está disponível em Minhas fichas.')})}</>}
 else if(tab==='Minhas fichas'){body=<>{heading('Minhas fichas','Seus treinos, organizados')}{workouts.length?workouts.map((w,i)=>box(<>{text(w.name,{fontSize:18,fontWeight:'700'})}{text(w.items.length+' exercícios',{color:C.muted,marginVertical:7})}{btn('Iniciar treino',()=>startWorkout(w))}</>)):box(<>{text('Sua primeira ficha começa aqui',{fontSize:18,fontWeight:'700'})}{btn('Criar ficha',()=>T('Criar treino'))}</>)}</>}
 else if(tab==='Treino'&&session){body=<>{heading(session.name,'Treino em andamento')}{box(<>{text(fmt(elapsed),{fontSize:38,fontWeight:'800',color:C.lav,textAlign:'center'})}{text('TEMPO DE TREINO',{fontSize:11,color:C.muted,textAlign:'center'})}</>)}{session.sets.map((set,i)=>box(<>{text(set.exercise,{fontWeight:'700'})}<View style={{flexDirection:'row',gap:8,marginTop:10}}><TextInput placeholder="kg" keyboardType="decimal-pad" placeholderTextColor={C.disabled} value={set.weight} onChangeText={v=>S(a=>a&&({...a,sets:a.sets.map((x,j)=>j===i?{...x,weight:v}:x)}))} style={{flex:1,color:C.white,backgroundColor:C.panel,padding:10,borderRadius:10}}/><TextInput placeholder="reps" keyboardType="number-pad" placeholderTextColor={C.disabled} value={set.reps} onChangeText={v=>S(a=>a&&({...a,sets:a.sets.map((x,j)=>j===i?{...x,reps:v}:x)}))} style={{flex:1,color:C.white,backgroundColor:C.panel,padding:10,borderRadius:10}}/><Pressable onPress={()=>S(a=>a&&({...a,sets:a.sets.map((x,j)=>j===i?{...x,done:!x.done}:x)}))} style={{backgroundColor:set.done?C.green:C.purple,padding:10,borderRadius:10}}><Check color="white"/></Pressable></View></>))}{btn('Finalizar treino',()=>Alert.alert('Finalizar treino?','Salvar a sessão de '+fmt(elapsed)+'?', [{text:'Continuar'},{text:'Finalizar',onPress:()=>{S(null);T('Início')}}]))}</>}
 else if(tab==='Perfil'){body=<>{heading('Perfil','PULSO · Seu treino no seu ritmo')}{box(text('Treinos e fichas são salvos neste aparelho.',{color:C.muted}))}</>}
 else {body=<>{heading('Olá, atleta.','Pronto para treinar no seu ritmo?')}{box(<>{text('SEU PRÓXIMO TREINO',{fontSize:11,color:C.muted})}{text(workouts[0]?.name||'Crie sua primeira ficha',{fontSize:19,fontWeight:'700',marginVertical:8})}{btn(session?'Continuar treino':'Iniciar treino',()=>session?T('Treino'):workouts[0]?startWorkout(workouts[0]):T('Criar treino'))}</>)}{btn('Explorar exercícios',()=>T('Exercícios'),true)}</>}
 return <SafeAreaView edges={['top','left','right']} style={{flex:1,backgroundColor:C.bg}}><StatusBar barStyle="light-content"/><View style={{paddingHorizontal:18,paddingTop:10,flex:1}}><View style={{flexDirection:'row',alignItems:'center',marginBottom:16}}><View style={{backgroundColor:C.purple,padding:8,borderRadius:11,marginRight:9}}><Activity color="white" size={18}/></View>{text('PULSO',{fontWeight:'800',letterSpacing:2,fontSize:19})}<View style={{flex:1}}/>{session&&text(fmt(elapsed),{color:C.lav,fontWeight:'700'})}</View><Animated.View {...swipeResponder.panHandlers} style={{flex:1,transform:[{translateX:slideX}]}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:20}}>{body}</ScrollView></Animated.View></View><View style={{backgroundColor:C.panel,borderTopWidth:1,borderColor:C.border,paddingTop:9,paddingBottom:Math.max(insets.bottom,9),flexDirection:'row',justifyContent:'space-around'}}>{MAIN_TABS.map(([label,Icon])=><Pressable key={label} onPress={()=>navigate(label,MAIN_TABS.findIndex(([name])=>name===label)>tabIndex?-1:1)} style={{alignItems:'center',minWidth:56,minHeight:44,justifyContent:'center'}}><Icon size={20} color={tab===label?C.lav:C.disabled}/><Text style={{fontSize:9,color:tab===label?C.lav:C.disabled,marginTop:3}}>{label==='Minhas fichas'?'Fichas':label==='Criar treino'?'Criar':label}</Text></Pressable>)}</View></SafeAreaView>
}
export default function App(){return <SafeAreaProvider><PulsoApp/></SafeAreaProvider>}
