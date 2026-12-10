// Pages/Buyer/Notifications.js
import React, { useState, useEffect, useCallback } from "react";
import { View, FlatList, TouchableOpacity, StatusBar, ActivityIndicator, RefreshControl } from "react-native";
import { Text } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useFonts, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL } from "../../config";
import { buyerColors as THEME } from "../../theme/buyer";
import { useSession } from "../../context/AuthContext";
import { buyerApi } from "../../services/api";
import { ErrorState } from "../../components/feedback";
const NOTIF_ICONS = {
  order_update:{icon:"package-variant",color:"#1565c0",bg:"#e3f2fd"},
  new_message: {icon:"message-text",  color:"#6a1b9a",bg:"#f3e5f5"},
  price_alert: {icon:"trending-up",   color:"#b07d00",bg:"#fff8e1"},
  order:       {icon:"package-variant",color:"#1565c0",bg:"#e3f2fd"},
  payment:     {icon:"credit-card-check-outline",color:"#2E7D32",bg:"#E8F5E9"},
  default:     {icon:"bell",          color:"#C2410C",bg:"#FFF1E8"},
};
function timeAgo(d){const diff=Math.floor((Date.now()-new Date(d))/60000);if(diff<1)return "Just now";if(diff<60)return diff+"m ago";if(diff<1440)return Math.floor(diff/60)+"h ago";return Math.floor(diff/1440)+"d ago";}

export default function Notifications({navigation,route}) {
  const {token,buyerId}=useSession(route);
  const [loadError,setLoadError]=useState(null);
  const [notifications,setNotifications]=useState([]);
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const [fontsLoaded]=useFonts({Poppins_400Regular,Poppins_500Medium,Poppins_600SemiBold,Poppins_700Bold,Poppins_800ExtraBold});

  const fetchNotifications=useCallback(async()=>{
    setLoadError(null);
    try{const data=await buyerApi.get("/notifications",{token});setNotifications(data.data||[]);}
    catch(err){setLoadError(err.message);}finally{setLoading(false);setRefreshing(false);}
  },[token,buyerId]);

  useEffect(()=>{fetchNotifications();},[]);

  async function markRead(id){
    try{await buyerApi.patch("/notifications/"+id+"/read",undefined,{token});setNotifications(prev=>prev.map(n=>n.id===id?{...n,is_read:true}:n));}catch{}
  }
  async function markAllRead(){
    try{await buyerApi.patch("/notifications/mark-all-read",undefined,{token});setNotifications(prev=>prev.map(n=>({...n,is_read:true})));}catch{}
  }

  if(!fontsLoaded) return <ActivityIndicator style={{flex:1}} color={THEME.primary}/>;
  const unreadCount=notifications.filter(n=>!n.is_read).length;

  return (
    <View style={{flex:1,backgroundColor:THEME.bg}}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg}/>
      <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:20,paddingTop:52,paddingBottom:16}}>
        <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
          <TouchableOpacity accessibilityLabel="Back" onPress={()=>navigation.goBack()}><Ionicons name="arrow-back" size={22} color={THEME.textDark}/></TouchableOpacity>
          <Text style={{fontSize:20,fontFamily:"Poppins_800ExtraBold",color:THEME.textDark}}>Notifications</Text>
          {unreadCount>0&&<View style={{backgroundColor:THEME.primary,width:22,height:22,borderRadius:11,alignItems:"center",justifyContent:"center"}}><Text style={{fontSize:11,fontFamily:"Poppins_700Bold",color:"#fff"}}>{unreadCount}</Text></View>}
        </View>
        {unreadCount>0&&<TouchableOpacity onPress={markAllRead}><Text style={{fontSize:12,fontFamily:"Poppins_600SemiBold",color:THEME.primary}}>Mark all read</Text></TouchableOpacity>}
      </View>
      {loading?(<ActivityIndicator style={{marginTop:60}} color={THEME.primary} size="large"/>):loadError?(<ErrorState message={loadError} onRetry={()=>{setLoading(true);fetchNotifications();}}/>):(
        <FlatList data={notifications} keyExtractor={item=>item.id.toString()}
          contentContainerStyle={{paddingHorizontal:20,paddingBottom:40}}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);fetchNotifications();}} tintColor={THEME.primary}/>}
          ListEmptyComponent={<View style={{alignItems:"center",marginTop:80}}><MaterialCommunityIcons name="bell-outline" size={52} color={THEME.textLight}/><Text style={{fontSize:15,fontFamily:"Poppins_600SemiBold",color:THEME.textLight,marginTop:12}}>No notifications</Text></View>}
          renderItem={({item})=>{
            const cfg=NOTIF_ICONS[item.type]||NOTIF_ICONS.default;
            return (
              <TouchableOpacity activeOpacity={0.8} onPress={()=>{markRead(item.id);if(item.order_id)navigation.navigate("OrderDetail",{orderId:item.order_id,token,buyerId});}}
                style={{backgroundColor:item.is_read?THEME.card:"#f0f7f0",borderRadius:14,padding:14,borderWidth:1,borderColor:item.is_read?THEME.border:THEME.primary+"44",marginBottom:10,flexDirection:"row",alignItems:"center",gap:12}}>
                <View style={{width:44,height:44,borderRadius:12,backgroundColor:cfg.bg,alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <MaterialCommunityIcons name={cfg.icon} size={22} color={cfg.color}/>
                </View>
                <View style={{flex:1}}>
                  <Text style={{fontSize:13,fontFamily:"Poppins_600SemiBold",color:THEME.textDark,marginBottom:2}}>{item.title}</Text>
                  <Text style={{fontSize:12,fontFamily:"Poppins_400Regular",color:THEME.textLight,lineHeight:18}}>{item.message||item.body}</Text>
                  <Text style={{fontSize:11,fontFamily:"Poppins_400Regular",color:THEME.textLight,marginTop:4}}>{timeAgo(item.created_at)}</Text>
                </View>
                {!item.is_read&&<View style={{width:8,height:8,borderRadius:4,backgroundColor:THEME.primary}}/>}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}