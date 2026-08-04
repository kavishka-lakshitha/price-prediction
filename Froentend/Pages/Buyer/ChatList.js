// Pages/Buyer/ChatList.js
import React, { useState, useEffect, useCallback } from "react";
import { View, Text, FlatList, TouchableOpacity, StatusBar, ActivityIndicator, RefreshControl } from "react-native";
import { useFonts, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL } from "../../config";

const THEME = { primary:"#4a6741",primaryDark:"#2e5c29",primaryBg:"#e8f5e9",bg:"#f7f9f4",card:"#ffffff",border:"#dce8dc",textDark:"#1c3d1a",textMid:"#4a6741",textLight:"#7a9e76" };

function timeAgo(d){const diff=Math.floor((Date.now()-new Date(d))/60000);if(diff<1)return "Now";if(diff<60)return diff+"m";if(diff<1440)return Math.floor(diff/60)+"h";return Math.floor(diff/1440)+"d";}

export default function ChatList({navigation,route}) {
  const {token,buyerId}=route?.params||{};
  const [chats,setChats]=useState([]);
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const [fontsLoaded]=useFonts({Poppins_400Regular,Poppins_500Medium,Poppins_600SemiBold,Poppins_700Bold,Poppins_800ExtraBold});

  const fetchChats=useCallback(async()=>{
    try{const res=await fetch(BASE_URL+"/messages/"+buyerId,{headers:{Authorization:"Bearer "+token,"ngrok-skip-browser-warning":"true"}});const data=await res.json();if(data.success)setChats(data.data);}
    catch(err){console.error(err.message);}finally{setLoading(false);setRefreshing(false);}
  },[token,buyerId]);

  useEffect(()=>{fetchChats();},[]);

  if(!fontsLoaded) return <ActivityIndicator style={{flex:1}} color={THEME.primary}/>;

  return (
    <View style={{flex:1,backgroundColor:THEME.bg}}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg}/>
      <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:20,paddingTop:52,paddingBottom:16}}>
        <TouchableOpacity onPress={()=>navigation.goBack()} style={{marginRight:12}}><Ionicons name="arrow-back" size={22} color={THEME.textDark}/></TouchableOpacity>
        <Text style={{fontSize:20,fontFamily:"Poppins_800ExtraBold",color:THEME.textDark}}>Messages</Text>
      </View>
      {loading?(<ActivityIndicator style={{marginTop:60}} color={THEME.primary} size="large"/>):(
        <FlatList data={chats} keyExtractor={item=>item.id.toString()}
          contentContainerStyle={{paddingHorizontal:20,paddingBottom:40}}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);fetchChats();}} tintColor={THEME.primary}/>}
          ListEmptyComponent={
            <View style={{alignItems:"center",marginTop:80}}>
              <MaterialCommunityIcons name="chat-outline" size={52} color={THEME.textLight}/>
              <Text style={{fontSize:15,fontFamily:"Poppins_600SemiBold",color:THEME.textLight,marginTop:12}}>No messages yet</Text>
              <Text style={{fontSize:13,fontFamily:"Poppins_400Regular",color:THEME.textLight,marginTop:4}}>Start chatting with farmers</Text>
            </View>
          }
          renderItem={({item})=>(
            <TouchableOpacity activeOpacity={0.8}
              onPress={()=>navigation.navigate("ChatScreen",{farmerId:item.farmer_id,farmerName:item.farm_name,token,buyerId})}
              style={{backgroundColor:THEME.card,borderRadius:14,padding:14,borderWidth:1,borderColor:THEME.border,marginBottom:10,flexDirection:"row",alignItems:"center",gap:12}}>
              <View style={{width:50,height:50,borderRadius:25,backgroundColor:THEME.primaryBg,alignItems:"center",justifyContent:"center"}}>
                <Text style={{fontSize:18,fontFamily:"Poppins_800ExtraBold",color:THEME.primary}}>{(item.farm_name||"F")[0].toUpperCase()}</Text>
              </View>
              <View style={{flex:1}}>
                <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:3}}>
                  <Text style={{fontSize:14,fontFamily:"Poppins_700Bold",color:THEME.textDark}}>{item.farm_name}</Text>
                  <Text style={{fontSize:11,fontFamily:"Poppins_400Regular",color:THEME.textLight}}>{timeAgo(item.created_at)}</Text>
                </View>
                <Text numberOfLines={1} style={{fontSize:12,fontFamily:"Poppins_400Regular",color:THEME.textLight}}>{item.content}</Text>
              </View>
              {parseInt(item.unread_count)>0&&(
                <View style={{width:20,height:20,borderRadius:10,backgroundColor:THEME.primary,alignItems:"center",justifyContent:"center"}}>
                  <Text style={{fontSize:10,fontFamily:"Poppins_700Bold",color:"#fff"}}>{item.unread_count}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}