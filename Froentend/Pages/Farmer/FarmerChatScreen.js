// Pages/Farmer/FarmerChatScreen.js
import React, { useState, useEffect, useRef } from "react";
import { View, FlatList, TouchableOpacity, StatusBar, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import { Text, TextInput, Alert } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useFonts, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { Ionicons } from "@expo/vector-icons";
import { FARMER_URL } from "../../config";
import { useSession } from "../../context/AuthContext";

const THEME = { primary:"#4a6741",primaryDark:"#2e5c29",primaryBg:"#e8f5e9",gold:"#b07d00",bg:"#f7f9f4",card:"#ffffff",border:"#dce8dc",textDark:"#1c3d1a",textMid:"#4a6741",textLight:"#7a9e76" };

function formatTime(d){return new Date(d).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit",hour12:true});}

export default function FarmerChatScreen({navigation,route}) {
  const {buyerId,buyerName,orderId}=route?.params||{};
  const {token,farmerId}=useSession(route);
  const [messages,setMessages]=useState([]);
  const [text,setText]=useState("");
  const [loading,setLoading]=useState(true);
  const [sending,setSending]=useState(false);
  const flatListRef=useRef(null);
  const pollingRef=useRef(null);
  const [fontsLoaded]=useFonts({Poppins_400Regular,Poppins_500Medium,Poppins_600SemiBold,Poppins_700Bold,Poppins_800ExtraBold});

  useEffect(()=>{
    fetchMessages();
    pollingRef.current=setInterval(fetchMessages,5000);
    return ()=>clearInterval(pollingRef.current);
  },[]);

  async function fetchMessages(){
    try{
      const res=await fetch(`${FARMER_URL}/messages/buyer/${buyerId}`,{headers:{Authorization:"Bearer "+token,"ngrok-skip-browser-warning":"true"}});
      const data=await res.json();
      if(data.success)setMessages(data.data);
    }catch(err){console.error(err.message);}finally{setLoading(false);}
  }

  async function sendMessage(){
    if(!text.trim())return;
    if(text.trim().length>1000){Alert.alert("Message too long","A message can be at most 1000 characters.");return;}
    const content=text.trim();setText("");setSending(true);
    try{
      const res=await fetch(`${FARMER_URL}/messages`,{method:"POST",headers:{"Content-Type":"application/json","ngrok-skip-browser-warning":"true",Authorization:"Bearer "+token},body:JSON.stringify({receiver_id:buyerId,receiver_type:"buyer",content,order_id:orderId||null})});
      const data=await res.json();
      if(data.success){setMessages(prev=>[...prev,data.data]);setTimeout(()=>flatListRef.current?.scrollToEnd({animated:true}),100);}
      else{setText(content);Alert.alert("Message not sent",data.error||"Please try again.");}
    }catch{setText(content);Alert.alert("Message not sent","Could not reach the server. Your message was kept — try again.");}finally{setSending(false);}
  }

  if(!fontsLoaded) return <ActivityIndicator style={{flex:1}} color={THEME.primary}/>;

  return (
    <View style={{flex:1,backgroundColor:THEME.bg}}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg}/>
      <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:20,paddingTop:52,paddingBottom:14,borderBottomWidth:1,borderBottomColor:THEME.border,backgroundColor:THEME.card}}>
        <TouchableOpacity accessibilityLabel="Back" onPress={()=>navigation.goBack()} style={{marginRight:12}}><Ionicons name="arrow-back" size={22} color={THEME.textDark}/></TouchableOpacity>
        <View style={{width:38,height:38,borderRadius:19,backgroundColor:THEME.primaryBg,alignItems:"center",justifyContent:"center",marginRight:10}}>
          <Text style={{fontSize:15,fontFamily:"Poppins_800ExtraBold",color:THEME.primary}}>{(buyerName||"B")[0].toUpperCase()}</Text>
        </View>
        <View style={{flex:1}}>
          <Text style={{fontSize:15,fontFamily:"Poppins_700Bold",color:THEME.textDark}}>{buyerName}</Text>
          <Text style={{fontSize:11,fontFamily:"Poppins_400Regular",color:THEME.textLight}}>Buyer</Text>
        </View>
      </View>

      {loading?(<ActivityIndicator style={{flex:1}} color={THEME.primary}/>):(
        <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":undefined} keyboardVerticalOffset={0}>
          <FlatList ref={flatListRef} data={messages} keyExtractor={item=>item.id.toString()}
            contentContainerStyle={{padding:20,gap:10}} showsVerticalScrollIndicator={false}
            onContentSizeChange={()=>flatListRef.current?.scrollToEnd({animated:false})}
            ListEmptyComponent={<View style={{alignItems:"center",marginTop:60}}><Text style={{fontSize:13,fontFamily:"Poppins_400Regular",color:THEME.textLight}}>Start the conversation</Text></View>}
            renderItem={({item})=>{
              const isMine=item.sender_type==="farmer";
              return (
                <View style={{alignItems:isMine?"flex-end":"flex-start"}}>
                  <View style={{maxWidth:"80%",backgroundColor:isMine?THEME.primary:THEME.card,borderRadius:16,padding:12,borderWidth:isMine?0:1,borderColor:THEME.border,borderBottomRightRadius:isMine?4:16,borderBottomLeftRadius:isMine?16:4}}>
                    <Text style={{fontSize:14,fontFamily:"Poppins_400Regular",color:isMine?"#fff":THEME.textDark,lineHeight:20}}>{item.content}</Text>
                    <Text style={{fontSize:10,fontFamily:"Poppins_400Regular",color:isMine?"rgba(255,255,255,0.6)":THEME.textLight,marginTop:4,textAlign:"right"}}>{formatTime(item.created_at)}</Text>
                  </View>
                </View>
              );
            }}
          />
          <View style={{flexDirection:"row",alignItems:"center",padding:16,borderTopWidth:1,borderTopColor:THEME.border,backgroundColor:THEME.card,gap:10}}>
            <View style={{flex:1,backgroundColor:THEME.bg,borderRadius:24,paddingHorizontal:16,paddingVertical:10,borderWidth:1,borderColor:THEME.border}}>
              <TextInput style={{fontSize:14,fontFamily:"Poppins_400Regular",color:THEME.textDark,maxHeight:100}} placeholder="Type a message..." maxLength={1000} accessibilityLabel="Message" placeholderTextColor={THEME.textLight} value={text} onChangeText={setText} multiline returnKeyType="send" onSubmitEditing={sendMessage}/>
            </View>
            <TouchableOpacity activeOpacity={0.8} onPress={sendMessage} disabled={sending||!text.trim()}
              style={{width:44,height:44,borderRadius:22,backgroundColor:text.trim()?THEME.primary:THEME.border,alignItems:"center",justifyContent:"center"}}>
              {sending?<ActivityIndicator color="#fff" size="small"/>:<Ionicons name="send" size={18} color="#fff"/>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}